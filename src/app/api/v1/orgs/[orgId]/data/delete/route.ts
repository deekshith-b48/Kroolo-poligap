import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { checkPermission, Permission } from '@/lib/security/rbac';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const dataDeletionSchema = z.object({
  dataTypes: z.array(z.enum([
    'documents',
    'document_analysis',
    'user_data',
    'actions',
    'reports',
    'all_user_data'
  ])),
  reason: z.enum([
    'gdpr_request',
    'ccpa_request',
    'user_account_deletion',
    'data_retention_policy',
    'legal_requirement',
    'user_request'
  ]),
  userIds: z.array(z.string()).optional(), // For bulk user deletion
  retentionOverride: z.boolean().default(false), // Override retention policies
  permanentDeletion: z.boolean().default(false), // Skip soft delete
  confirmationToken: z.string().min(1), // Required confirmation
  purpose: z.string().min(1).max(500)
});

/**
 * POST /api/v1/orgs/[orgId]/data/delete
 * Delete organization data for compliance (GDPR Right to be Forgotten)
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
    const orgId = params.orgId;
    
    if (!userId || !orgId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = dataDeletionSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user has deletion permissions (admin only for safety)
    const accessCheck = await checkPermission(
      userId,
      orgId,
      Permission.ORG_MANAGE,
      undefined,
      'organization'
    );

    if (!accessCheck.allowed) {
      return NextResponse.json({ 
        error: 'Insufficient permissions - admin access required for data deletion',
        details: accessCheck.reason 
      }, { status: 403 });
    }

    // Validate confirmation token
    const expectedToken = await generateDeletionToken(orgId, validatedData.dataTypes);
    if (validatedData.confirmationToken !== expectedToken) {
      return NextResponse.json({ 
        error: 'Invalid confirmation token',
        hint: 'Generate a new confirmation token from the admin panel'
      }, { status: 400 });
    }

    // Create deletion job record
    const deletionJobId = new ObjectId();
    const deletionJob = {
      _id: deletionJobId,
      orgId: new ObjectId(orgId),
      requestedBy: new ObjectId(userId),
      dataTypes: validatedData.dataTypes,
      reason: validatedData.reason,
      userIds: validatedData.userIds?.map(id => new ObjectId(id)),
      retentionOverride: validatedData.retentionOverride,
      permanentDeletion: validatedData.permanentDeletion,
      purpose: validatedData.purpose,
      status: 'processing',
      
      // Progress tracking
      progress: {
        totalSteps: validatedData.dataTypes.length,
        completedSteps: 0,
        currentStep: 'initializing',
        deletedRecords: 0,
        estimatedCompletion: null
      },
      
      // Compliance metadata
      complianceMetadata: {
        regulation: validatedData.reason.includes('gdpr') ? 'GDPR' : 
                   validatedData.reason.includes('ccpa') ? 'CCPA' : 'Internal',
        legalBasis: 'Right to be forgotten / Data subject request',
        retention: validatedData.permanentDeletion ? 'permanent_deletion' : 'soft_delete',
        auditRetention: new Date(Date.now() + 7 * 365 * 24 * 60 * 60 * 1000) // 7 years
      },
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('data_deletion_jobs').insertOne(deletionJob);

    // Start deletion processing (async)
    processDataDeletion(deletionJobId.toString(), validatedData, orgId, userId);

    // Log the deletion request
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'data.deletion_requested',
      resourceType: 'data_deletion',
      resourceId: deletionJobId.toString(),
      details: {
        dataTypes: validatedData.dataTypes,
        reason: validatedData.reason,
        purpose: validatedData.purpose,
        permanentDeletion: validatedData.permanentDeletion,
        userIds: validatedData.userIds?.length || 0
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        deletionJobId: deletionJobId.toString(),
        status: 'processing',
        estimatedCompletion: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes
        checkStatus: `/api/v1/orgs/${orgId}/data/delete/${deletionJobId.toString()}`,
        compliance: {
          regulation: deletionJob.complianceMetadata.regulation,
          auditRetention: deletionJob.complianceMetadata.auditRetention.toISOString(),
          reversible: !validatedData.permanentDeletion
        },
        warning: validatedData.permanentDeletion ? 
          'PERMANENT DELETION: This action cannot be undone' :
          'Soft deletion: Data can be recovered within retention period'
      }
    });

  } catch (error) {
    console.error('Data deletion request error:', error);
    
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
 * GET /api/v1/orgs/[orgId]/data/delete/[jobId]
 * Check deletion job status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { orgId: string; jobId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    const { orgId, jobId } = params;
    
    if (!ObjectId.isValid(jobId)) {
      return NextResponse.json({ error: 'Invalid job ID' }, { status: 400 });
    }

    const db = await connectToDatabase();
    
    // Get deletion job
    const deletionJob = await db.collection('data_deletion_jobs').findOne({
      _id: new ObjectId(jobId),
      orgId: new ObjectId(orgId)
    });

    if (!deletionJob) {
      return NextResponse.json({ error: 'Deletion job not found' }, { status: 404 });
    }

    // Verify user can access this deletion job
    if (deletionJob.requestedBy.toString() !== userId) {
      const accessCheck = await checkPermission(userId, orgId, Permission.ORG_MANAGE);
      if (!accessCheck.allowed) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }
    }

    // Format response
    const response: any = {
      jobId: deletionJob._id.toString(),
      status: deletionJob.status,
      progress: deletionJob.progress,
      dataTypes: deletionJob.dataTypes,
      reason: deletionJob.reason,
      createdAt: deletionJob.createdAt.toISOString(),
      complianceMetadata: deletionJob.complianceMetadata
    };

    if (deletionJob.status === 'completed') {
      response.completedAt = deletionJob.completedAt?.toISOString();
      response.summary = deletionJob.summary;
    }

    if (deletionJob.status === 'failed') {
      response.error = deletionJob.error;
    }

    return NextResponse.json({
      success: true,
      data: response
    });

  } catch (error) {
    console.error('Deletion status check error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Process data deletion asynchronously
 */
async function processDataDeletion(
  jobId: string,
  deletionConfig: any,
  orgId: string,
  userId: string
): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    // Update job status
    await updateDeletionJob(jobId, {
      status: 'processing',
      'progress.currentStep': 'starting_deletion'
    });

    const deletionSummary: any = {};
    let completedSteps = 0;
    let totalDeletedRecords = 0;

    // Delete each data type
    for (const dataType of deletionConfig.dataTypes) {
      if (dataType === 'all_user_data') {
        // Delete all user data types
        const allTypes = ['documents', 'document_analysis', 'user_data', 'actions', 'reports'];
        for (const type of allTypes) {
          const result = await deleteDataType(type, orgId, deletionConfig, db);
          deletionSummary[type] = result;
          totalDeletedRecords += result.deletedCount;
        }
        completedSteps = allTypes.length;
      } else {
        const result = await deleteDataType(dataType, orgId, deletionConfig, db);
        deletionSummary[dataType] = result;
        totalDeletedRecords += result.deletedCount;
        completedSteps++;
      }

      // Update progress
      await updateDeletionJob(jobId, {
        'progress.completedSteps': completedSteps,
        'progress.currentStep': `deleted_${dataType}`,
        'progress.deletedRecords': totalDeletedRecords
      });
    }

    // Complete the job
    await updateDeletionJob(jobId, {
      status: 'completed',
      summary: deletionSummary,
      'progress.currentStep': 'completed',
      'progress.completedSteps': deletionConfig.dataTypes.length,
      'progress.deletedRecords': totalDeletedRecords,
      completedAt: new Date()
    });

    // Log completion
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'data.deletion_completed',
      resourceType: 'data_deletion',
      resourceId: jobId,
      details: {
        deletedRecords: totalDeletedRecords,
        dataTypes: deletionConfig.dataTypes,
        permanentDeletion: deletionConfig.permanentDeletion,
        summary: deletionSummary
      },
      ipAddress: 'system',
      userAgent: 'deletion-processor'
    });

  } catch (error) {
    console.error('Deletion processing failed:', error);
    
    // Mark job as failed
    await updateDeletionJob(jobId, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error',
      failedAt: new Date()
    });
  }
}

/**
 * Delete specific data type
 */
async function deleteDataType(
  dataType: string,
  orgId: string,
  config: any,
  db: any
): Promise<{ deletedCount: number; method: string; timestamp: string }> {
  const timestamp = new Date().toISOString();
  
  let collection: string;
  const filter: any = { orgId: new ObjectId(orgId) };

  // Add user filter if specified
  if (config.userIds?.length > 0) {
    switch (dataType) {
      case 'documents':
        filter.createdBy = { $in: config.userIds };
        break;
      case 'user_data':
        filter._id = { $in: config.userIds };
        break;
      default:
        filter.userId = { $in: config.userIds };
    }
  }

  switch (dataType) {
    case 'documents':
      collection = 'documents';
      break;
    case 'document_analysis':
      collection = 'document_analysis';
      break;
    case 'user_data':
      collection = 'users';
      break;
    case 'actions':
      collection = 'actions';
      break;
    case 'reports':
      collection = 'reports';
      break;
    default:
      return { deletedCount: 0, method: 'skipped', timestamp };
  }

  let deletedCount = 0;
  let method = '';

  if (config.permanentDeletion) {
    // Permanent deletion
    const result = await db.collection(collection).deleteMany(filter);
    deletedCount = result.deletedCount;
    method = 'permanent_deletion';
  } else {
    // Soft deletion
    const result = await db.collection(collection).updateMany(
      { ...filter, deletedAt: { $exists: false } },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: new ObjectId(config.requestedBy),
          deletionReason: config.reason,
          deletionJobId: new ObjectId(config.jobId)
        }
      }
    );
    deletedCount = result.modifiedCount;
    method = 'soft_deletion';
  }

  return { deletedCount, method, timestamp };
}

/**
 * Generate deletion confirmation token
 */
async function generateDeletionToken(
  orgId: string,
  dataTypes: string[]
): Promise<string> {
  const crypto = require('crypto');
  
  const tokenData = {
    orgId,
    dataTypes: dataTypes.sort(),
    timestamp: Date.now(),
    salt: process.env.DELETION_TOKEN_SALT || 'default-deletion-salt'
  };
  
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(tokenData))
    .digest('hex')
    .substring(0, 16); // 16 character token
}

/**
 * Update deletion job status
 */
async function updateDeletionJob(jobId: string, updates: any): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    await db.collection('data_deletion_jobs').updateOne(
      { _id: new ObjectId(jobId) },
      { 
        $set: {
          ...updates,
          updatedAt: new Date()
        }
      }
    );
    
  } catch (error) {
    console.error('Failed to update deletion job:', error);
  }
}

/**
 * List deletion jobs for organization
 */
export async function getOrganizationDeletionJobs(
  orgId: string,
  limit: number = 50
): Promise<any[]> {
  try {
    const db = await connectToDatabase();
    
    const jobs = await db.collection('data_deletion_jobs')
      .find({ orgId: new ObjectId(orgId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    
    return jobs;
    
  } catch (error) {
    console.error('Failed to get deletion jobs:', error);
    return [];
  }
}

/**
 * Recover soft-deleted data (if within retention period)
 */
export async function recoverSoftDeletedData(
  orgId: string,
  dataType: string,
  resourceIds: string[],
  recoveredBy: string
): Promise<{ recoveredCount: number; errors: string[] }> {
  try {
    const db = await connectToDatabase();
    
    let collection: string;
    switch (dataType) {
      case 'documents':
        collection = 'documents';
        break;
      case 'document_analysis':
        collection = 'document_analysis';
        break;
      case 'user_data':
        collection = 'users';
        break;
      case 'actions':
        collection = 'actions';
        break;
      case 'reports':
        collection = 'reports';
        break;
      default:
        return { recoveredCount: 0, errors: ['Invalid data type'] };
    }
    
    // Check retention period (30 days default)
    const retentionPeriod = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const result = await db.collection(collection).updateMany(
      {
        _id: { $in: resourceIds.map(id => new ObjectId(id)) },
        orgId: new ObjectId(orgId),
        deletedAt: { $exists: true, $gte: retentionPeriod }
      },
      {
        $unset: {
          deletedAt: 1,
          deletedBy: 1,
          deletionReason: 1,
          deletionJobId: 1
        },
        $set: {
          recoveredAt: new Date(),
          recoveredBy: new ObjectId(recoveredBy)
        }
      }
    );
    
    return {
      recoveredCount: result.modifiedCount,
      errors: []
    };
    
  } catch (error) {
    console.error('Data recovery failed:', error);
    return {
      recoveredCount: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error']
    };
  }
}
