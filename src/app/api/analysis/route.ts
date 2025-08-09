import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT, hasPermission, PERMISSIONS } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Analysis API - Compliance analysis operations
 * Based on the complete architecture specification
 */

interface AnalysisRequest {
  documentIds: string[];
  frameworks: string[];
  analysisType: 'comprehensive' | 'quick' | 'targeted';
  priority: 'low' | 'normal' | 'high';
  options?: {
    includeRecommendations: boolean;
    generateReports: boolean;
    notifyOnCompletion: boolean;
  };
}

interface AnalysisFilter {
  status?: string;
  framework?: string;
  priority?: string;
  documentId?: string;
  dateRange?: {
    from: string;
    to: string;
  };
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

    // Check permissions
    if (!hasPermission(user, PERMISSIONS.ANALYSIS_VIEW)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100);
    const status = searchParams.get('status') || '';
    const framework = searchParams.get('framework') || '';
    const priority = searchParams.get('priority') || '';
    const documentId = searchParams.get('documentId') || '';
    const sort = searchParams.get('sort') || 'createdAt';
    const order = searchParams.get('order') || 'desc';

    // Build filter query
    const filter: any = {
      organizationId: user.orgId,
      isActive: true
    };

    if (status) filter.status = status;
    if (framework) filter['input.frameworks'] = framework;
    if (priority) filter.priority = priority;
    if (documentId) filter['input.documentIds'] = documentId;

    // Connect to database
    const db = await connectToDatabase();
    const analysesCollection = db.collection('analyses');

    // Build aggregation pipeline
    const pipeline = [
      { $match: filter },
      {
        $lookup: {
          from: 'documents',
          localField: 'input.documentIds',
          foreignField: 'documentId',
          as: 'documents'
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
        $addFields: {
          creator: { $arrayElemAt: ['$creator', 0] },
          documentCount: { $size: '$documents' },
          completionPercentage: {
            $cond: {
              if: { $eq: ['$status', 'completed'] },
              then: 100,
              else: {
                $cond: {
                  if: { $eq: ['$status', 'processing'] },
                  then: { $ifNull: ['$progress.percentage', 0] },
                  else: 0
                }
              }
            }
          }
        }
      },
      {
        $project: {
          analysisId: '$analysisId',
          status: 1,
          priority: 1,
          type: '$input.analysisType',
          frameworks: '$input.frameworks',
          documentCount: 1,
          completionPercentage: 1,
          results: {
            overallScore: '$results.overallScore',
            totalGaps: { $size: { $ifNull: ['$results.gaps', []] } },
            criticalGaps: {
              $size: {
                $filter: {
                  input: { $ifNull: ['$results.gaps', []] },
                  cond: { $eq: ['$$this.severity', 'critical'] }
                }
              }
            }
          },
          creator: {
            name: '$creator.name',
            email: '$creator.email'
          },
          createdAt: 1,
          updatedAt: 1,
          estimatedCompletion: 1
        }
      },
      { $sort: { [sort]: order === 'desc' ? -1 : 1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit }
    ];

    // Execute queries
    const [analyses, totalCount] = await Promise.all([
      analysesCollection.aggregate(pipeline).toArray(),
      analysesCollection.countDocuments(filter)
    ]);

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      success: true,
      data: {
        analyses: analyses,
        pagination: {
          page,
          limit,
          total: totalCount,
          pages: totalPages,
          hasNext: hasNextPage,
          hasPrev: hasPrevPage
        }
      }
    });

  } catch (error) {
    console.error('Analysis retrieval error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve analyses' },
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

    // Check permissions
    if (!hasPermission(user, PERMISSIONS.ANALYSIS_RUN)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    const analysisData: AnalysisRequest = await request.json();

    // Validate input
    if (!analysisData.documentIds || analysisData.documentIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Document IDs are required' },
        { status: 400 }
      );
    }

    if (!analysisData.frameworks || analysisData.frameworks.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Compliance frameworks are required' },
        { status: 400 }
      );
    }

    // Connect to database
    const db = await connectToDatabase();
    const analysesCollection = db.collection('analyses');
    const documentsCollection = db.collection('documents');

    // Verify document access
    const accessibleDocuments = await documentsCollection.find({
      documentId: { $in: analysisData.documentIds },
      organizationId: user.orgId,
      isActive: true
    }).toArray();

    if (accessibleDocuments.length !== analysisData.documentIds.length) {
      return NextResponse.json(
        { success: false, error: 'Some documents are not accessible' },
        { status: 403 }
      );
    }

    // Generate analysis ID and record
    const analysisId = `analysis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const analysisRecord = {
      analysisId: analysisId,
      organizationId: user.orgId,
      status: 'queued',
      priority: analysisData.priority || 'normal',
      input: {
        documentIds: analysisData.documentIds,
        frameworks: analysisData.frameworks,
        analysisType: analysisData.analysisType || 'comprehensive',
        options: analysisData.options || {
          includeRecommendations: true,
          generateReports: false,
          notifyOnCompletion: true
        }
      },
      progress: {
        percentage: 0,
        currentStep: 'queued',
        steps: [
          'queued',
          'document_processing',
          'compliance_analysis',
          'gap_identification',
          'recommendation_generation',
          'report_generation',
          'completed'
        ]
      },
      results: {
        overallScore: null,
        gaps: [],
        recommendations: [],
        reports: []
      },
      metrics: {
        documentsProcessed: 0,
        totalDocuments: analysisData.documentIds.length,
        processingTime: null,
        aiConfidence: null
      },
      createdBy: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      estimatedCompletion: new Date(Date.now() + (analysisData.analysisType === 'quick' ? 5 : 30) * 60 * 1000),
      isActive: true
    };

    // Insert analysis record
    await analysesCollection.insertOne(analysisRecord);

    // Update document analysis statistics
    await documentsCollection.updateMany(
      { documentId: { $in: analysisData.documentIds } },
      {
        $inc: { 'stats.analysisCount': 1 },
        $set: { 'stats.lastAnalyzed': new Date() },
        $addToSet: { 'analysisHistory': analysisId }
      }
    );

    // In production, you would:
    // 1. Queue the analysis job in a message queue (Redis/SQS)
    // 2. Send to AI orchestrator service
    // 3. Start document processing pipeline
    // 4. Set up progress tracking and notifications

    // For now, simulate immediate queuing
    console.log(`Analysis ${analysisId} queued for processing`);

    return NextResponse.json({
      success: true,
      data: {
        analysisId: analysisId,
        status: 'queued',
        estimatedCompletion: analysisRecord.estimatedCompletion,
        message: 'Analysis has been queued for processing'
      }
    });

  } catch (error) {
    console.error('Analysis creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create analysis' },
      { status: 500 }
    );
  }
}
