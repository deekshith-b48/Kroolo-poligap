import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const registerDocumentSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  category: z.string().optional(),
  type: z.string().optional(),
  tags: z.array(z.string()).optional(),
  source: z.string().optional(),
  sourceId: z.string().optional(),
  externalUrl: z.string().url().optional(),
  isActive: z.boolean().optional(),
});

/**
 * POST /api/v1/orgs/:orgId/documents
 * Register a new document (without upload)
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

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId } = params;
    const body = await request.json();
    const validatedData = registerDocumentSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has document creation permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance', 'editor'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Check if organization exists
    const org = await db.collection('orgs').findOne({ _id: new ObjectId(orgId) });
    if (!org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    }

    // Create document record
    const docId = new ObjectId();
    const documentRecord = {
      _id: docId,
      orgId: new ObjectId(orgId),
      title: validatedData.title,
      owner: new ObjectId(userId),
      platform: validatedData.source || 'manual',
      versions: [], // No versions initially for manual registration
      tags: validatedData.tags || [],
      createdAt: new Date(),
      status: 'active',
      description: validatedData.description,
      category: validatedData.category || 'general',
      type: validatedData.type || 'document',
      source: validatedData.source || 'manual',
      sourceId: validatedData.sourceId,
      language: 'en', // Default language
      isActive: validatedData.isActive !== false,
      collaborators: [],
      permissions: {
        public: false,
        orgLevel: true,
        restrictedUsers: []
      },
      metadata: {
        author: user.displayName || user.name,
        department: 'Manual Registration',
        approvalStatus: 'pending',
        version: '1.0',
        externalUrl: validatedData.externalUrl
      }
    };

    // Insert document record
    await db.collection('documents').insertOne(documentRecord);

    // Create event for activity feed
    const eventRecord = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      type: 'document.created',
      title: 'Document Registered',
      description: `${validatedData.title} was registered by ${user.displayName || user.name}`,
      entityType: 'document',
      entityId: docId,
      timestamp: new Date(),
      severity: 'info',
      category: 'document',
      metadata: {
        changes: {
          status: 'created'
        },
        source: validatedData.source
      },
      isRead: false,
      readBy: [],
      isSystem: false,
      visibility: 'org',
      relatedEvents: []
    };

    await db.collection('events').insertOne(eventRecord);

    // Log the document registration
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'document.registered',
      resourceType: 'document',
      resourceId: docId.toString(),
      details: {
        title: validatedData.title,
        source: validatedData.source,
        type: validatedData.type,
        category: validatedData.category
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        docId: docId.toString(),
        title: validatedData.title,
        status: 'active',
        createdAt: documentRecord.createdAt.toISOString(),
        nextSteps: {
          view: `/api/v1/orgs/${orgId}/documents/${docId.toString()}`,
          upload: `/api/v1/orgs/${orgId}/documents/upload`,
          analyze: `/api/v1/orgs/${orgId}/analysis`
        }
      }
    });

  } catch (error) {
    console.error('Document registration error:', error);
    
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

/**
 * GET /api/v1/orgs/:orgId/documents
 * List documents for an organization
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { orgId: string } }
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

    const { orgId } = params;
    const url = new URL(request.url);
    
    // Parse query parameters
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);
    const search = url.searchParams.get('search');
    const category = url.searchParams.get('category');
    const type = url.searchParams.get('type');
    const tags = url.searchParams.get('tags')?.split(',').filter(Boolean);
    const status = url.searchParams.get('status');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') === 'asc' ? 1 : -1;

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Build query filter
    const filter: any = { orgId: new ObjectId(orgId) };
    
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (category) filter.category = category;
    if (type) filter.type = type;
    if (tags && tags.length > 0) filter.tags = { $in: tags };
    if (status) filter.status = status;

    // Build sort options
    const sortOptions: any = {};
    sortOptions[sortBy] = sortOrder;

    // Execute query with pagination
    const skip = (page - 1) * limit;
    
    const [documents, totalCount] = await Promise.all([
      db.collection('documents')
        .find(filter)
        .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection('documents').countDocuments(filter)
    ]);

    // Get user names for owners
    const ownerIds = Array.from(new Set(documents.map(doc => doc.owner)));
    const owners = await db.collection('users')
      .find({ _id: { $in: ownerIds } })
      .project({ _id: 1, displayName: 1, name: 1, email: 1 })
      .toArray();
    
    const ownerMap = new Map(owners.map(owner => [
      owner._id.toString(), 
      {
        id: owner._id.toString(),
        name: owner.displayName || owner.name,
        email: owner.email
      }
    ]));

    // Format response
    const formattedDocuments = documents.map(doc => ({
      id: doc._id.toString(),
      title: doc.title,
      description: doc.description,
      category: doc.category,
      type: doc.type,
      tags: doc.tags,
      status: doc.status,
      owner: ownerMap.get(doc.owner.toString()),
      platform: doc.platform,
      source: doc.source,
      versions: doc.versions?.length || 0,
      isActive: doc.isActive,
      createdAt: doc.createdAt.toISOString(),
      metadata: {
        author: doc.metadata?.author,
        department: doc.metadata?.department,
        approvalStatus: doc.metadata?.approvalStatus,
        version: doc.metadata?.version,
        nextReviewDate: doc.metadata?.nextReviewDate,
        externalUrl: doc.metadata?.externalUrl
      }
    }));

    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      success: true,
      data: {
        documents: formattedDocuments,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1
        },
        filters: {
          search,
          category,
          type,
          tags,
          status,
          sortBy,
          sortOrder: sortOrder === 1 ? 'asc' : 'desc'
        }
      }
    });

  } catch (error) {
    console.error('Document listing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
