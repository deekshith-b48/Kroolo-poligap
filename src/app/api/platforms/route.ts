import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyJWT, hasPermission, PERMISSIONS } from '@/lib/auth';

/**
 * Platform Connections API - Manage third-party integrations
 * Based on the complete architecture specification
 */

interface PlatformConnectionRequest {
  platformType: string;
  name: string;
  configuration: {
    apiKey?: string;
    apiSecret?: string;
    baseUrl?: string;
    webhookUrl?: string;
    scopes?: string[];
    customFields?: Record<string, any>;
  };
  syncSettings: {
    enabled: boolean;
    frequency: 'realtime' | 'hourly' | 'daily' | 'weekly';
    syncTypes: string[];
    filters?: Record<string, any>;
  };
  isActive?: boolean;
}

interface ConnectionFilter {
  platformType?: string;
  status?: string;
  isActive?: boolean;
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
    if (!hasPermission(user, PERMISSIONS.INTEGRATIONS_READ)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const platformType = searchParams.get('platformType') || '';
    const status = searchParams.get('status') || '';
    const includeInactive = searchParams.get('includeInactive') === 'true';

    // Build filter query
    const filter: any = {
      organizationId: user.orgId
    };

    if (platformType) filter.platformType = platformType;
    if (status) filter.status = status;
    if (!includeInactive) filter.isActive = true;

    // Connect to database
    const db = await connectToDatabase();
    const connectionsCollection = db.collection('platform_connections');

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
          // Mask sensitive configuration data
          configuration: {
            $mergeObjects: [
              '$configuration',
              {
                apiKey: {
                  $cond: {
                    if: { $gt: [{ $strLenCP: { $ifNull: ['$configuration.apiKey', ''] } }, 0] },
                    then: '***********',
                    else: null
                  }
                },
                apiSecret: {
                  $cond: {
                    if: { $gt: [{ $strLenCP: { $ifNull: ['$configuration.apiSecret', ''] } }, 0] },
                    then: '***********',
                    else: null
                  }
                }
              }
            ]
          }
        }
      },
      {
        $project: {
          connectionId: 1,
          platformType: 1,
          name: 1,
          status: 1,
          configuration: 1,
          syncSettings: 1,
          lastSync: 1,
          syncStats: 1,
          health: 1,
          creator: {
            name: '$creator.name',
            email: '$creator.email'
          },
          createdAt: 1,
          updatedAt: 1,
          isActive: 1
        }
      },
      { $sort: { createdAt: -1 } }
    ];

    const connections = await connectionsCollection.aggregate(pipeline).toArray();

    // Get connection statistics
    const stats = await connectionsCollection.aggregate([
      { $match: { organizationId: user.orgId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } },
          connected: { $sum: { $cond: [{ $eq: ['$status', 'connected'] }, 1, 0] } },
          byPlatform: {
            $push: {
              platform: '$platformType',
              status: '$status',
              isActive: '$isActive'
            }
          }
        }
      }
    ]).toArray();

    return NextResponse.json({
      success: true,
      data: {
        connections: connections,
        statistics: stats[0] || {
          total: 0,
          active: 0,
          connected: 0,
          byPlatform: []
        }
      }
    });

  } catch (error) {
    console.error('Platform connections retrieval error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve platform connections' },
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
    if (!hasPermission(user, PERMISSIONS.INTEGRATIONS_MANAGE)) {
      return NextResponse.json(
        { success: false, error: 'Permission denied' },
        { status: 403 }
      );
    }

    const connectionData: PlatformConnectionRequest = await request.json();

    // Validate input
    if (!connectionData.platformType || !connectionData.name) {
      return NextResponse.json(
        { success: false, error: 'Platform type and name are required' },
        { status: 400 }
      );
    }

    // Connect to database
    const db = await connectToDatabase();
    const connectionsCollection = db.collection('platform_connections');

    // Check for duplicate connections
    const existingConnection = await connectionsCollection.findOne({
      organizationId: user.orgId,
      platformType: connectionData.platformType,
      name: connectionData.name,
      isActive: true
    });

    if (existingConnection) {
      return NextResponse.json(
        { success: false, error: 'A connection with this name already exists for this platform' },
        { status: 409 }
      );
    }

    // Generate connection ID and record
    const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const connectionRecord = {
      connectionId: connectionId,
      organizationId: user.orgId,
      platformType: connectionData.platformType,
      name: connectionData.name,
      configuration: {
        ...connectionData.configuration,
        // In production, encrypt sensitive data
        encryptedAt: new Date()
      },
      syncSettings: {
        enabled: connectionData.syncSettings?.enabled || false,
        frequency: connectionData.syncSettings?.frequency || 'daily',
        syncTypes: connectionData.syncSettings?.syncTypes || [],
        filters: connectionData.syncSettings?.filters || {},
        lastSync: null,
        nextSync: null
      },
      status: 'testing', // Initial status
      health: {
        status: 'unknown',
        lastCheck: new Date(),
        uptime: 0,
        responseTime: null,
        errorCount: 0
      },
      syncStats: {
        totalSyncs: 0,
        successfulSyncs: 0,
        failedSyncs: 0,
        lastSyncDuration: null,
        recordsSynced: 0
      },
      createdBy: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: connectionData.isActive !== false
    };

    // Insert connection record
    await connectionsCollection.insertOne(connectionRecord);

    // In production, you would:
    // 1. Test the connection with provided credentials
    // 2. Register webhooks if supported
    // 3. Perform initial sync if enabled
    // 4. Set up monitoring and health checks
    // 5. Log the connection creation in audit logs

    // Simulate connection testing
    setTimeout(async () => {
      try {
        const testResult = await simulateConnectionTest(connectionData.platformType);
        await connectionsCollection.updateOne(
          { connectionId: connectionId },
          {
            $set: {
              status: testResult.success ? 'connected' : 'error',
              'health.status': testResult.success ? 'healthy' : 'error',
              'health.lastCheck': new Date(),
              'health.responseTime': testResult.responseTime,
              updatedAt: new Date()
            }
          }
        );
      } catch (error) {
        console.error('Connection test failed:', error);
      }
    }, 2000);

    return NextResponse.json({
      success: true,
      data: {
        connectionId: connectionId,
        status: 'testing',
        message: 'Platform connection created successfully. Testing connection...'
      }
    });

  } catch (error) {
    console.error('Platform connection creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create platform connection' },
      { status: 500 }
    );
  }
}

// Helper function to simulate connection testing
async function simulateConnectionTest(platformType: string): Promise<{ success: boolean; responseTime: number }> {
  // Simulate network delay
  const delay = Math.random() * 2000 + 500; // 500-2500ms
  await new Promise(resolve => setTimeout(resolve, delay));
  
  // Simulate success/failure based on platform type
  const successRate = platformType === 'github' ? 0.9 : 0.8;
  const success = Math.random() < successRate;
  
  return {
    success,
    responseTime: delay
  };
}
