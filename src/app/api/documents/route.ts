import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT, hasPermission, PERMISSIONS } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Enhanced Documents API with comprehensive functionality
 * Based on the complete architecture specification
 */

interface DocumentFilter {
  search?: string;
  type?: string;
  source?: string;
  status?: string;
  tags?: string[];
  dateRange?: {
    from: string;
    to: string;
  };
}

interface DocumentUpload {
  title?: string;
  type?: string;
  category?: string;
  tags?: string[];
  visibility?: 'organization' | 'team' | 'private';
  customFields?: Record<string, any>;
}

interface DocumentAnalysisRequest {
  frameworks: string[];
  analysisType: 'comprehensive' | 'quick' | 'targeted';
  priority: 'low' | 'normal' | 'high';
}

export async function GET(request: NextRequest) {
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
    const { searchParams } = new URL(request.url);

    // Parse query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100);
    const search = searchParams.get('search') || '';
    const type = searchParams.get('type') || '';
    const source = searchParams.get('source') || '';
    const status = searchParams.get('status') || '';
    const sort = searchParams.get('sort') || 'createdAt';
    const order = searchParams.get('order') || 'desc';
    const tags = searchParams.get('tags')?.split(',').filter(Boolean) || [];

    // Build filter query
    const filter: any = {
      organizationId: user.orgId,
      isActive: true
    };

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { filename: { $regex: search, $options: 'i' } },
        { 'content.originalText': { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } }
      ];
    }

    if (type) filter.type = type;
    if (source) filter.source = source;
    if (status) filter.status = status;
    if (tags.length > 0) filter.tags = { $in: tags };

    // Connect to database
    const db = await connectToDatabase();
    const documentsCollection = db.collection('documents');

    // Build aggregation pipeline
    const pipeline = [
      { $match: filter },
      {
        $lookup: {
          from: 'users',
          localField: 'createdBy',
          foreignField: '_id',
          as: 'creator'
        }
      },
      {
        $addFields: {
          creator: { $arrayElemAt: ['$creator', 0] }
        }
      },
      {
        $project: {
          _id: 1,
          title: 1,
          filename: 1,
          type: 1,
          category: 1,
          source: 1,
          status: 1,
          'analysis.overallScore': 1,
          'analysis.riskLevel': 1,
          'analysis.lastAnalyzed': 1,
          'storage.size': 1,
          tags: 1,
          createdAt: 1,
          updatedAt: 1,
          'creator.name': 1,
          'creator.email': 1,
          'stats.views': 1,
          'stats.analyses': 1
        }
      },
      { $sort: { [sort]: order === 'desc' ? -1 : 1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit }
    ];

    // Execute query
    const documents = await documentsCollection.aggregate(pipeline).toArray();
    const total = await documentsCollection.countDocuments(filter);

    // Calculate pagination info
    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    // Get document type and source statistics
    const statsAggregation = [
      { $match: filter },
      {
        $group: {
          _id: null,
          totalSize: { $sum: '$storage.size' },
          typeBreakdown: {
            $push: '$type'
          },
          sourceBreakdown: {
            $push: '$source'
          },
          statusBreakdown: {
            $push: '$status'
          }
        }
      }
    ];

    const [stats] = await documentsCollection.aggregate(statsAggregation).toArray();

    return NextResponse.json({
      success: true,
      data: {
        documents,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext,
          hasPrev
        },
        statistics: {
          totalSize: stats?.totalSize || 0,
          typeBreakdown: groupBy(stats?.typeBreakdown || []),
          sourceBreakdown: groupBy(stats?.sourceBreakdown || []),
          statusBreakdown: groupBy(stats?.statusBreakdown || [])
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Documents retrieval error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve documents',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    // Handle multipart form data for file upload
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { success: false, error: 'File too large. Maximum size is 50MB.' },
        { status: 400 }
      );
    }

    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/markdown'
    ];

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file type' },
        { status: 400 }
      );
    }

    // Parse additional form data
    const uploadData: DocumentUpload = {
      title: formData.get('title') as string || file.name,
      type: formData.get('type') as string || 'document',
      category: formData.get('category') as string || 'general',
      tags: (formData.get('tags') as string)?.split(',').filter(Boolean) || [],
      visibility: (formData.get('visibility') as any) || 'organization',
      customFields: formData.get('customFields') 
        ? JSON.parse(formData.get('customFields') as string) 
        : {}
    };

    // Generate document ID and storage paths
    const documentId = `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const orgPath = `${user.orgId}`;
    const storagePath = `s3://poligap/${orgPath}/${documentId}`;

    // Calculate file checksum (simplified - in production use crypto)
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const checksum = `sha256:${Array.from(uint8Array).map(b => b.toString(16).padStart(2, '0')).join('')}`;

    // Connect to database
    const db = await connectToDatabase();
    const documentsCollection = db.collection('documents');

    // Create document record
    const documentRecord = {
      documentId: documentId, // Use string ID as primary identifier
      organizationId: user.orgId,
      title: uploadData.title,
      filename: file.name,
      type: uploadData.type,
      category: uploadData.category,
      source: 'upload',
      sourceId: documentId,
      status: 'uploaded',
      
      // Processing pipeline
      processingSteps: [
        {
          step: 'upload',
          status: 'completed',
          startedAt: new Date(),
          completedAt: new Date()
        },
        {
          step: 'ocr',
          status: 'queued',
          startedAt: null,
          completedAt: null
        },
        {
          step: 'normalization', 
          status: 'pending',
          startedAt: null,
          completedAt: null
        },
        {
          step: 'embedding',
          status: 'pending',
          startedAt: null,
          completedAt: null
        }
      ],

      // Content placeholder (will be filled during processing)
      content: {
        originalText: '',
        normalizedText: '',
        wordCount: 0,
        pageCount: 0,
        language: 'unknown',
        encoding: 'utf-8',
        sections: [],
        entities: []
      },

      // Storage information
      storage: {
        originalPath: `${storagePath}/original/${file.name}`,
        processedPath: `${storagePath}/processed/`,
        thumbnailPath: `${storagePath}/thumbnail.jpg`,
        size: file.size,
        mimeType: file.type,
        checksum,
        compressed: false,
        storageClass: 'standard'
      },

      // Analysis placeholder
      analysis: {
        lastAnalyzed: null,
        overallScore: null,
        riskLevel: null,
        frameworks: {},
        analysisMetadata: {}
      },

      // Version control
      versions: [
        {
          version: 1,
          changes: 'Initial upload',
          updatedBy: user.id,
          updatedAt: new Date(),
          checksum,
          storagePath: `${storagePath}/versions/v1/`
        }
      ],
      currentVersion: 1,

      // Metadata
      tags: uploadData.tags,
      customFields: uploadData.customFields,
      visibility: uploadData.visibility,
      accessList: [
        {
          userId: user.id,
          permission: 'edit',
          grantedAt: new Date()
        }
      ],

      // Statistics
      stats: {
        views: 0,
        downloads: 0,
        analyses: 0,
        lastViewed: null,
        lastDownloaded: null
      },

      // Tracking
      createdBy: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      isActive: true
    };

    // Insert document record
    await documentsCollection.insertOne(documentRecord);

    // In production, you would:
    // 1. Upload file to S3 storage
    // 2. Publish document.uploaded event to message queue
    // 3. Trigger OCR and processing pipeline
    // 4. Update organization usage statistics

    // Mock storage upload simulation
    const uploadSuccess = true; // Simulate S3 upload

    if (uploadSuccess) {
      // Update processing status
      await documentsCollection.updateOne(
        { documentId: documentId },
        { 
          $set: { 
            'processingSteps.1.status': 'queued',
            'processingSteps.1.startedAt': new Date()
          }
        }
      );

      // Simulate message queue publication
      console.log(`Published document.uploaded event for ${documentId}`);
    }

    return NextResponse.json({
      success: true,
      data: {
        documentId,
        status: 'uploaded',
        processingStatus: 'queued',
        estimatedProcessingTime: Math.floor(file.size / 1024 / 1024) * 30 + 60, // ~30s per MB + 1min base
        metadata: {
          filename: file.name,
          size: file.size,
          mimeType: file.type,
          checksum
        },
        storage: {
          path: storagePath,
          url: null // Will be generated after processing
        }
      },
      message: 'Document uploaded successfully',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Document upload error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to upload document',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Helper function to group array elements by value
function groupBy(array: any[]): Record<string, number> {
  return array.reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});
}
