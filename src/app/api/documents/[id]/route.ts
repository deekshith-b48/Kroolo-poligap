import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Individual Document API
 * GET /api/documents/[id] - Get document details
 * PUT /api/documents/[id] - Update document
 * DELETE /api/documents/[id] - Delete document
 */

interface DocumentUpdateRequest {
  title?: string;
  type?: string;
  category?: string;
  tags?: string[];
  customFields?: Record<string, any>;
  visibility?: 'organization' | 'team' | 'private';
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const user = authResult.user;
    const documentId = params.id;

    // Connect to database
    const db = await connectToDatabase();
    const documentsCollection = db.collection('documents');

    // Build aggregation pipeline for detailed document info
    const pipeline = [
      {
        $match: {
          documentId: documentId,
          organizationId: user.orgId,
          isActive: true
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'createdBy',
          foreignField: '_id',
          as: 'creator'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'versions.updatedBy',
          foreignField: '_id',
          as: 'versionUsers'
        }
      },
      {
        $addFields: {
          creator: { $arrayElemAt: ['$creator', 0] },
          versionsWithUsers: {
            $map: {
              input: '$versions',
              as: 'version',
              in: {
                $mergeObjects: [
                  '$$version',
                  {
                    updatedByUser: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: '$versionUsers',
                            cond: { $eq: ['$$this._id', '$$version.updatedBy'] }
                          }
                        },
                        0
                      ]
                    }
                  }
                ]
              }
            }
          }
        }
      },
      {
        $project: {
          'creator.password': 0,
          'creator.mfaSecret': 0,
          'versionUsers.password': 0,
          'versionUsers.mfaSecret': 0,
          'versionsWithUsers.updatedByUser.password': 0,
          'versionsWithUsers.updatedByUser.mfaSecret': 0
        }
      }
    ];

    const [document] = await documentsCollection.aggregate(pipeline).toArray();

    if (!document) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    // Update view statistics
    await documentsCollection.updateOne(
      { documentId: documentId },
      {
        $inc: { 'stats.views': 1 },
        $set: { 'stats.lastViewed': new Date() }
      }
    );

    // Get related documents (same type or tags)
    const relatedDocuments = await documentsCollection.aggregate([
      {
        $match: {
          _id: { $ne: documentId },
          organizationId: user.orgId,
          isActive: true,
          $or: [
            { type: document.type },
            { tags: { $in: document.tags || [] } }
          ]
        }
      },
      {
        $project: {
          _id: 1,
          title: 1,
          type: 1,
          'analysis.overallScore': 1,
          createdAt: 1
        }
      },
      { $limit: 5 }
    ]).toArray();

    // Format response
    const response = {
      ...document,
      versions: document.versionsWithUsers,
      relatedDocuments,
      accessPermissions: {
        canEdit: document.createdBy === user.id || user.role === 'admin',
        canDelete: document.createdBy === user.id || user.role === 'admin',
        canAnalyze: ['admin', 'analyst'].includes(user.role),
        canShare: document.createdBy === user.id || user.role === 'admin'
      }
    };

    return NextResponse.json({
      success: true,
      data: response,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Document retrieval error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve document',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const user = authResult.user;
    const documentId = params.id;
    const updateData: DocumentUpdateRequest = await request.json();

    // Connect to database
    const db = await connectToDatabase();
    const documentsCollection = db.collection('documents');

    // Check if document exists and user has permission
    const existingDocument = await documentsCollection.findOne({
      documentId: documentId,
      organizationId: user.orgId,
      isActive: true
    });

    if (!existingDocument) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    // Check permissions
    const canEdit = existingDocument.createdBy === user.id || 
                   user.role === 'admin' || 
                   existingDocument.accessList?.some((access: any) => 
                     access.userId === user.id && ['edit', 'admin'].includes(access.permission)
                   );

    if (!canEdit) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    // Build update object
    const updateFields: any = {
      updatedAt: new Date()
    };

    if (updateData.title) updateFields.title = updateData.title;
    if (updateData.type) updateFields.type = updateData.type;
    if (updateData.category) updateFields.category = updateData.category;
    if (updateData.tags) updateFields.tags = updateData.tags;
    if (updateData.visibility) updateFields.visibility = updateData.visibility;
    if (updateData.customFields) {
      updateFields.customFields = {
        ...existingDocument.customFields,
        ...updateData.customFields
      };
    }

    // Create new version if significant changes
    const significantChanges = updateData.title !== existingDocument.title ||
                              updateData.type !== existingDocument.type ||
                              updateData.category !== existingDocument.category;

    if (significantChanges) {
      const newVersion = {
        version: existingDocument.currentVersion + 1,
        changes: 'Metadata updated',
        updatedBy: user.id,
        updatedAt: new Date(),
        checksum: existingDocument.storage.checksum,
        storagePath: existingDocument.storage.originalPath
      };

      updateFields.$push = { versions: newVersion };
      updateFields.currentVersion = newVersion.version;
    }

    // Update document
    const result = await documentsCollection.updateOne(
      { documentId: documentId },
      significantChanges ? updateFields : { $set: updateFields }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    // Get updated document
    const updatedDocument = await documentsCollection.findOne({ documentId: documentId });

    // In production, you would:
    // 1. Publish document.updated event
    // 2. Trigger re-analysis if type/category changed
    // 3. Update search index
    // 4. Notify collaborators of changes

    return NextResponse.json({
      success: true,
      data: updatedDocument,
      message: 'Document updated successfully',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Document update error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update document',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const user = authResult.user;
    const documentId = params.id;
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get('permanent') === 'true';

    // Connect to database
    const db = await connectToDatabase();
    const documentsCollection = db.collection('documents');

    // Check if document exists and user has permission
    const existingDocument = await documentsCollection.findOne({
      documentId: documentId,
      organizationId: user.orgId,
      isActive: true
    });

    if (!existingDocument) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    // Check permissions
    const canDelete = existingDocument.createdBy === user.id || 
                     user.role === 'admin';

    if (!canDelete) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    let result;

    if (permanent && user.role === 'admin') {
      // Permanent deletion (admin only)
      result = await documentsCollection.deleteOne({ documentId: documentId });
      
      // In production, you would:
      // 1. Delete files from S3 storage
      // 2. Remove from vector database (AstraDB)
      // 3. Clean up related analysis records
      // 4. Update usage statistics
      
    } else {
      // Soft delete
      result = await documentsCollection.updateOne(
        { documentId: documentId },
        {
          $set: {
            isActive: false,
            deletedAt: new Date(),
            deletedBy: user.id
          }
        }
      );
    }

    // Check if operation was successful
    const wasSuccessful = 'deletedCount' in result 
      ? result.deletedCount > 0 
      : result.matchedCount > 0;

    if (!wasSuccessful) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    // Remove from any active analyses
    const analysesCollection = db.collection('analyses');
    await analysesCollection.updateMany(
      {
        organizationId: user.orgId,
        'input.documentIds': documentId,
        status: { $in: ['queued', 'processing'] }
      },
      {
        $pull: { 'input.documentIds': documentId } as any,
        $set: { updatedAt: new Date() }
      }
    );

    return NextResponse.json({
      success: true,
      message: permanent ? 'Document permanently deleted' : 'Document moved to trash',
      data: {
        documentId,
        deletedAt: new Date().toISOString(),
        permanent
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Document deletion error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete document',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
