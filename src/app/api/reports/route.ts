import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT, hasPermission, PERMISSIONS } from '@/lib/auth';

/**
 * Reports API - Generate and manage compliance reports
 * Based on the complete architecture specification
 */

interface ReportRequest {
  type: 'compliance_summary' | 'gap_analysis' | 'policy_coverage' | 'audit_trail' | 'custom';
  title: string;
  description?: string;
  parameters: {
    dateRange: {
      from: string;
      to: string;
    };
    frameworks?: string[];
    documentIds?: string[];
    analysisIds?: string[];
    includeCharts?: boolean;
    includeRecommendations?: boolean;
    groupBy?: 'framework' | 'document' | 'severity' | 'date';
    format?: 'pdf' | 'excel' | 'json';
  };
  recipients?: {
    emails: string[];
    includeAttachment: boolean;
    scheduledDelivery?: string; // ISO date string
  };
}

interface ReportFilter {
  type?: string;
  status?: string;
  createdBy?: string;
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
    if (!hasPermission(user, PERMISSIONS.REPORTS_READ)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100);
    const type = searchParams.get('type') || '';
    const status = searchParams.get('status') || '';
    const createdBy = searchParams.get('createdBy') || '';
    const sort = searchParams.get('sort') || 'createdAt';
    const order = searchParams.get('order') || 'desc';

    // Build filter query
    const filter: any = {
      organizationId: user.orgId,
      isActive: true
    };

    if (type) filter.type = type;
    if (status) filter.status = status;
    if (createdBy) filter.createdBy = createdBy;

    // Connect to database
    const db = await connectToDatabase();
    const reportsCollection = db.collection('reports');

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
          creator: { $arrayElemAt: ['$creator', 0] },
          downloadUrl: {
            $cond: {
              if: { $eq: ['$status', 'completed'] },
              then: { $concat: ['/api/reports/', '$reportId', '/download'] },
              else: null
            }
          }
        }
      },
      {
        $project: {
          reportId: 1,
          type: 1,
          title: 1,
          description: 1,
          status: 1,
          progress: 1,
          format: '$parameters.format',
          downloadUrl: 1,
          fileSize: 1,
          creator: {
            name: '$creator.name',
            email: '$creator.email'
          },
          createdAt: 1,
          completedAt: 1,
          expiresAt: 1,
          downloadCount: 1
        }
      },
      { $sort: { [sort]: order === 'desc' ? -1 : 1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit }
    ];

    // Execute queries
    const [reports, totalCount] = await Promise.all([
      reportsCollection.aggregate(pipeline).toArray(),
      reportsCollection.countDocuments(filter)
    ]);

    // Get report statistics
    const stats = await reportsCollection.aggregate([
      { $match: { organizationId: user.orgId, isActive: true } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          processing: { $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
          byType: {
            $push: {
              type: '$type',
              status: '$status'
            }
          }
        }
      }
    ]).toArray();

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      success: true,
      data: {
        reports: reports,
        statistics: stats[0] || {
          total: 0,
          completed: 0,
          processing: 0,
          failed: 0,
          byType: []
        },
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
    console.error('Reports retrieval error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve reports' },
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
    if (!hasPermission(user, PERMISSIONS.REPORTS_GENERATE)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    const reportData: ReportRequest = await request.json();

    // Validate input
    if (!reportData.type || !reportData.title) {
      return NextResponse.json(
        { success: false, error: 'Report type and title are required' },
        { status: 400 }
      );
    }

    if (!reportData.parameters?.dateRange) {
      return NextResponse.json(
        { success: false, error: 'Date range is required' },
        { status: 400 }
      );
    }

    // Connect to database
    const db = await connectToDatabase();
    const reportsCollection = db.collection('reports');

    // Generate report ID and record
    const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const reportRecord = {
      reportId: reportId,
      organizationId: user.orgId,
      type: reportData.type,
      title: reportData.title,
      description: reportData.description || '',
      status: 'queued',
      progress: {
        percentage: 0,
        currentStep: 'queued',
        steps: [
          'queued',
          'data_collection',
          'analysis',
          'formatting',
          'generation',
          'completed'
        ]
      },
      parameters: {
        ...reportData.parameters,
        format: reportData.parameters.format || 'pdf'
      },
      recipients: reportData.recipients,
      output: {
        fileUrl: null,
        fileName: null,
        fileSize: null,
        mimeType: null
      },
      metrics: {
        dataPoints: 0,
        processingTime: null,
        generationTime: null
      },
      createdBy: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      downloadCount: 0,
      isActive: true
    };

    // Insert report record
    await reportsCollection.insertOne(reportRecord);

    // In production, you would:
    // 1. Queue the report generation job
    // 2. Start data collection from relevant collections
    // 3. Generate charts and visualizations
    // 4. Format according to requested format (PDF/Excel/JSON)
    // 5. Upload to S3 or file storage
    // 6. Send notifications when complete

    // Simulate report generation
    setTimeout(async () => {
      try {
        await simulateReportGeneration(reportId, reportData);
      } catch (error) {
        console.error('Report generation failed:', error);
        await reportsCollection.updateOne(
          { reportId: reportId },
          {
            $set: {
              status: 'failed',
              'progress.percentage': 0,
              'progress.currentStep': 'failed',
              updatedAt: new Date()
            }
          }
        );
      }
    }, 1000);

    return NextResponse.json({
      success: true,
      data: {
        reportId: reportId,
        status: 'queued',
        message: 'Report generation has been queued'
      }
    });

  } catch (error) {
    console.error('Report creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create report' },
      { status: 500 }
    );
  }
}

// Helper function to simulate report generation
async function simulateReportGeneration(reportId: string, reportData: ReportRequest) {
  const db = await connectToDatabase();
  const reportsCollection = db.collection('reports');

  const steps = ['data_collection', 'analysis', 'formatting', 'generation', 'completed'];
  
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const percentage = Math.round(((i + 1) / steps.length) * 100);
    
    // Update progress
    await reportsCollection.updateOne(
      { reportId: reportId },
      {
        $set: {
          status: step === 'completed' ? 'completed' : 'processing',
          'progress.percentage': percentage,
          'progress.currentStep': step,
          updatedAt: new Date(),
          ...(step === 'completed' && {
            completedAt: new Date(),
            'output.fileUrl': `/api/reports/${reportId}/download`,
            'output.fileName': `${reportData.title.replace(/\s+/g, '_')}.${reportData.parameters.format || 'pdf'}`,
            'output.fileSize': Math.floor(Math.random() * 5000000 + 1000000), // 1-5MB
            'output.mimeType': reportData.parameters.format === 'excel' 
              ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              : reportData.parameters.format === 'json'
              ? 'application/json'
              : 'application/pdf'
          })
        }
      }
    );

    // Simulate processing time
    if (step !== 'completed') {
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
    }
  }
}
