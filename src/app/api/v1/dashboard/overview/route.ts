import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Dashboard Overview API - Get dashboard statistics and recent activity
 * GET /api/v1/dashboard/overview
 */

interface DashboardOverviewResponse {
  success: boolean;
  message: string;
  data?: {
    stats: {
      totalDocuments: number;
      documentsProcessedToday: number;
      complianceScore: number;
      riskItems: number;
      platformsConnected: number;
    };
    recentDocuments: Array<{
      id: string;
      title: string;
      type: string;
      source: string;
      uploadedAt: string;
      status: string;
      complianceScore?: number;
    }>;
    recentActivity: Array<{
      id: string;
      type: string;
      description: string;
      timestamp: string;
      userId: string;
      userDisplayName: string;
    }>;
    alerts: Array<{
      id: string;
      type: 'warning' | 'error' | 'info';
      title: string;
      description: string;
      createdAt: string;
      priority: 'low' | 'medium' | 'high' | 'critical';
    }>;
    quickActions: Array<{
      id: string;
      title: string;
      description: string;
      action: string;
      icon: string;
    }>;
  };
  errors?: string[];
}

export async function GET(request: NextRequest): Promise<NextResponse<DashboardOverviewResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to access dashboard']
      }, { status: 401 });
    }

    const userId = authResult.user.id;
    const organizationId = (authResult.user as any).organizationId;

    // Connect to database
    const db = await connectToDatabase();
    
    // Get collections
    const documentsCollection = db.collection('documents');
    const auditLogsCollection = db.collection('audit_logs');
    const platformIntegrationsCollection = db.collection('platform_integrations');
    const notificationsCollection = db.collection('notifications');

    // Calculate stats
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Total documents for organization
    const totalDocuments = await documentsCollection.countDocuments({
      organizationId: new ObjectId(organizationId)
    });

    // Documents processed today
    const documentsProcessedToday = await documentsCollection.countDocuments({
      organizationId: new ObjectId(organizationId),
      'analysis.lastAnalyzed': { $gte: startOfDay }
    });

    // Get average compliance score
    const complianceScoreAgg = await documentsCollection.aggregate([
      { $match: { organizationId: new ObjectId(organizationId), 'analysis.overallScore': { $exists: true } } },
      { $group: { _id: null, avgScore: { $avg: '$analysis.overallScore' } } }
    ]).toArray();
    const complianceScore = complianceScoreAgg.length > 0 ? Math.round(complianceScoreAgg[0].avgScore) : 0;

    // Count risk items (low compliance scores)
    const riskItems = await documentsCollection.countDocuments({
      organizationId: new ObjectId(organizationId),
      'analysis.overallScore': { $lt: 70 } // Consider scores below 70% as risk items
    });

    // Count connected platforms
    const platformsConnected = await platformIntegrationsCollection.countDocuments({
      organizationId: new ObjectId(organizationId),
      status: 'connected'
    });

    // Get recent documents (last 10)
    const recentDocumentsData = await documentsCollection.find({
      organizationId: new ObjectId(organizationId)
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

    const recentDocuments = recentDocumentsData.map(doc => ({
      id: doc._id.toString(),
      title: doc.title || doc.filename || 'Untitled Document',
      type: doc.type || 'document',
      source: doc.source || 'manual',
      uploadedAt: doc.createdAt.toISOString(),
      status: doc.status || 'processing',
      complianceScore: doc.analysis?.overallScore || undefined
    }));

    // Get recent activity (last 20 audit log entries)
    const recentActivityData = await auditLogsCollection.find({
      organizationId: organizationId,
      action: { $in: ['document.uploaded', 'document.analyzed', 'platform.connected', 'user.login'] }
    })
    .sort({ timestamp: -1 })
    .limit(20)
    .toArray();

    const recentActivity = recentActivityData.map(log => ({
      id: log._id.toString(),
      type: log.action.split('.')[1], // Extract action type after the dot
      description: generateActivityDescription(log),
      timestamp: log.timestamp.toISOString(),
      userId: log.userId,
      userDisplayName: log.details?.userDisplayName || 'System User'
    }));

    // Get alerts/notifications
    const alertsData = await notificationsCollection.find({
      organizationId: new ObjectId(organizationId),
      status: 'unread',
      type: { $in: ['alert', 'warning', 'system'] }
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

    const alerts = alertsData.map(alert => ({
      id: alert._id.toString(),
      type: mapNotificationTypeToAlertType(alert.type),
      title: alert.title || 'System Alert',
      description: alert.message || alert.content || 'No description available',
      createdAt: alert.createdAt.toISOString(),
      priority: alert.priority || 'medium'
    }));

    // Define quick actions
    const quickActions = [
      {
        id: 'upload-document',
        title: 'Upload Document',
        description: 'Upload and analyze a new document',
        action: '/dashboard/documents/upload',
        icon: 'upload'
      },
      {
        id: 'connect-platform',
        title: 'Connect Platform',
        description: 'Integrate with external platforms',
        action: '/dashboard/integrations',
        icon: 'link'
      },
      {
        id: 'run-analysis',
        title: 'Run Analysis',
        description: 'Analyze documents for compliance',
        action: '/dashboard/analysis',
        icon: 'analyze'
      },
      {
        id: 'view-reports',
        title: 'View Reports',
        description: 'Generate compliance reports',
        action: '/dashboard/reports',
        icon: 'report'
      }
    ];

    return NextResponse.json({
      success: true,
      message: 'Dashboard overview retrieved successfully',
      data: {
        stats: {
          totalDocuments,
          documentsProcessedToday,
          complianceScore,
          riskItems,
          platformsConnected
        },
        recentDocuments,
        recentActivity,
        alerts,
        quickActions
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Dashboard overview API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while fetching dashboard data']
    }, { status: 500 });
  }
}

// Helper function to generate human-readable activity descriptions
function generateActivityDescription(log: any): string {
  switch (log.action) {
    case 'document.uploaded':
      return `Document "${log.details?.filename || 'Unknown'}" was uploaded`;
    case 'document.analyzed':
      return `Document analysis completed with ${log.details?.score || 'unknown'}% compliance`;
    case 'platform.connected':
      return `Connected to ${log.details?.platform || 'external platform'}`;
    case 'user.login':
      return `User logged in from ${log.details?.location || 'unknown location'}`;
    default:
      return log.details?.description || 'System activity occurred';
  }
}

// Helper function to map notification types to alert types
function mapNotificationTypeToAlertType(notificationType: string): 'warning' | 'error' | 'info' {
  switch (notificationType) {
    case 'error':
    case 'critical':
      return 'error';
    case 'warning':
    case 'alert':
      return 'warning';
    default:
      return 'info';
  }
}
