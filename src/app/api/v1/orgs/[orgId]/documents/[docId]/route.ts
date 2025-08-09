import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

/**
 * GET /api/v1/orgs/:orgId/documents/:docId
 * Get document details
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { orgId: string; docId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId, docId } = params;
    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get document details
    const document = await db.collection('documents').findOne({
      _id: new ObjectId(docId),
      orgId: new ObjectId(orgId)
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Get document versions
    const versions = await db.collection('document_versions')
      .find({ docId: new ObjectId(docId) })
      .sort({ createdAt: -1 })
      .toArray();

    // Get latest analysis if available
    const latestVersion = versions.find(v => v.isLatest);
    let analysis = null;
    if (latestVersion) {
      analysis = await db.collection('document_analysis').findOne({
        docVersionId: latestVersion._id
      });
    }

    // Get owner details
    const owner = await db.collection('users').findOne({
      _id: document.owner
    });

    // Get collaborators details
    const collaborators = await db.collection('users')
      .find({ _id: { $in: document.collaborators || [] } })
      .project({ _id: 1, displayName: 1, name: 1, email: 1 })
      .toArray();

    // Format response
    const formattedDocument = {
      id: document._id.toString(),
      title: document.title,
      description: document.description,
      category: document.category,
      type: document.type,
      tags: document.tags,
      status: document.status,
      platform: document.platform,
      source: document.source,
      sourceId: document.sourceId,
      language: document.language,
      isActive: document.isActive,
      owner: {
        id: owner?._id.toString(),
        name: owner?.displayName || owner?.name,
        email: owner?.email
      },
      collaborators: collaborators.map(c => ({
        id: c._id.toString(),
        name: c.displayName || c.name,
        email: c.email
      })),
      permissions: document.permissions,
      metadata: document.metadata,
      versions: versions.map(v => ({
        id: v._id.toString(),
        filename: v.filename,
        contentType: v.contentType,
        size: v.size,
        processingStatus: v.processingStatus,
        isLatest: v.isLatest,
        createdAt: v.createdAt.toISOString(),
        uploadedBy: v.uploadedBy?.toString()
      })),
      analysis: analysis ? {
        id: analysis._id.toString(),
        complianceScore: analysis.complianceScore,
        overallRiskLevel: analysis.overallRiskLevel,
        frameworks: analysis.frameworks,
        analysisDate: analysis.analysisDate?.toISOString(),
        gapsCount: analysis.gaps?.length || 0,
        recommendationsCount: analysis.recommendations?.length || 0
      } : null,
      createdAt: document.createdAt.toISOString()
    };

    return NextResponse.json({
      success: true,
      data: formattedDocument
    });

  } catch (error) {
    console.error('Document detail error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * PUT /api/v1/orgs/:orgId/documents/:docId
 * Update document metadata
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { orgId: string; docId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId, docId } = params;
    const body = await request.json();
    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has edit permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance', 'editor'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get current document
    const document = await db.collection('documents').findOne({
      _id: new ObjectId(docId),
      orgId: new ObjectId(orgId)
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Check if user can edit this document (owner or admin)
    const canEdit = user.roles.includes('admin') || 
                   document.owner.toString() === userId ||
                   document.collaborators?.includes(new ObjectId(userId));

    if (!canEdit) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Prepare update fields
    const updateFields: any = {
      updatedAt: new Date()
    };

    // Allow updating specific fields
    const allowedFields = ['title', 'description', 'category', 'type', 'tags', 'isActive'];
    allowedFields.forEach(field => {
      if (body[field] !== undefined) {
        updateFields[field] = body[field];
      }
    });

    // Update metadata if provided
    if (body.metadata) {
      updateFields['metadata'] = {
        ...document.metadata,
        ...body.metadata
      };
    }

    // Update document
    await db.collection('documents').updateOne(
      { _id: new ObjectId(docId) },
      { $set: updateFields }
    );

    return NextResponse.json({
      success: true,
      data: {
        docId: docId,
        updated: Object.keys(updateFields),
        updatedAt: updateFields.updatedAt.toISOString()
      }
    });

  } catch (error) {
    console.error('Document update error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * DELETE /api/v1/orgs/:orgId/documents/:docId
 * Soft delete a document
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { orgId: string; docId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId, docId } = params;
    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has delete permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get current document
    const document = await db.collection('documents').findOne({
      _id: new ObjectId(docId),
      orgId: new ObjectId(orgId)
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Check if user can delete this document (admin or owner)
    const canDelete = user.roles.includes('admin') || 
                     document.owner.toString() === userId;

    if (!canDelete) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Soft delete the document
    await db.collection('documents').updateOne(
      { _id: new ObjectId(docId) },
      { 
        $set: { 
          status: 'deleted',
          deletedAt: new Date(),
          deletedBy: new ObjectId(userId)
        }
      }
    );

    return NextResponse.json({
      success: true,
      data: {
        docId: docId,
        status: 'deleted',
        deletedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Document deletion error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
