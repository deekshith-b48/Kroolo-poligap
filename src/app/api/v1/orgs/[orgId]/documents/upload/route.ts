import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { s3Client } from '@/lib/aws/s3';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const uploadRequestSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string(),
  size: z.number().min(1).max(50 * 1024 * 1024), // 50MB limit
  checksum: z.string().optional(),
});

/**
 * POST /api/v1/orgs/:orgId/documents/upload
 * Generate presigned URL for document upload
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { orgId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Type assertion to access our custom user properties
    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId } = params;
    const body = await request.json();
    const validatedData = uploadRequestSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has upload permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance', 'editor'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Check organization storage limits
    const org = await db.collection('orgs').findOne({ _id: new ObjectId(orgId) });
    if (!org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    }

    // Check if organization has reached storage limit
    if (org.usage?.currentStorageGB >= org.limits?.maxStorageGB) {
      return NextResponse.json({ 
        error: 'Storage limit exceeded',
        details: {
          current: org.usage.currentStorageGB,
          limit: org.limits.maxStorageGB
        }
      }, { status: 413 });
    }

    // Generate unique document ID and S3 key
    const docId = new ObjectId();
    const versionId = new ObjectId();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const s3Key = `documents/${orgId}/${docId.toString()}/${versionId.toString()}/${timestamp}_${validatedData.filename}`;

    // Generate presigned URL for upload (expires in 15 minutes)
    const putCommand = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET,
      Key: s3Key,
      ContentType: validatedData.contentType,
      ContentLength: validatedData.size,
      Metadata: {
        orgId: orgId,
        docId: docId.toString(),
        versionId: versionId.toString(),
        uploadedBy: userId,
        originalFilename: validatedData.filename,
        checksum: validatedData.checksum || '',
      }
    });

    const uploadUrl = await getSignedUrl(s3Client, putCommand, { 
      expiresIn: 15 * 60 // 15 minutes
    });

    // Create pending document record
    const documentRecord = {
      _id: docId,
      orgId: new ObjectId(orgId),
      title: validatedData.filename.replace(/\.[^/.]+$/, ''), // Remove extension
      owner: new ObjectId(userId),
      platform: 'upload',
      versions: [versionId],
      tags: [],
      createdAt: new Date(),
      status: 'uploading',
      metadata: {
        author: user.displayName || user.name,
        department: 'Manual Upload',
        approvalStatus: 'pending',
        version: '1.0'
      },
      permissions: {
        public: false,
        orgLevel: true,
        restrictedUsers: []
      }
    };

    const versionRecord = {
      _id: versionId,
      docId: docId,
      s3Key: s3Key,
      filename: validatedData.filename,
      contentType: validatedData.contentType,
      size: validatedData.size,
      hash: validatedData.checksum,
      processingStatus: 'pending',
      uploadedBy: new ObjectId(userId),
      isLatest: true,
      createdAt: new Date()
    };

    // Insert both records in a transaction
    const client = await connectToClient();
    const sessionTx = client.startSession();
    try {
      await sessionTx.withTransaction(async () => {
        await db.collection('documents').insertOne(documentRecord);
        await db.collection('document_versions').insertOne(versionRecord);
      });
    } finally {
      await sessionTx.endSession();
    }

    // Log the upload initiation
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'document.upload_initiated',
      resourceType: 'document',
      resourceId: docId.toString(),
      details: {
        filename: validatedData.filename,
        size: validatedData.size,
        contentType: validatedData.contentType,
        s3Key: s3Key
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        docId: docId.toString(),
        versionId: versionId.toString(),
        uploadUrl: uploadUrl,
        expiresIn: 15 * 60, // seconds
        s3Key: s3Key,
        nextSteps: {
          complete: `/api/v1/orgs/${orgId}/documents/${docId.toString()}/upload-complete`,
          cancel: `/api/v1/orgs/${orgId}/documents/${docId.toString()}/cancel`
        }
      }
    });

  } catch (error) {
    console.error('Document upload initiation error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Invalid request data',
        details: error.errors
      }, { status: 400 });
    }

    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
