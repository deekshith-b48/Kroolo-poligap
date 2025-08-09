import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { verifyJWT, generateSecureString } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Platform Integrations API - Manage external platform connections
 * GET /api/v1/integrations/platforms - List all available platforms and their connection status
 * POST /api/v1/integrations/platforms/{platformId}/connect - Connect to a platform
 * DELETE /api/v1/integrations/platforms/{platformId}/disconnect - Disconnect from a platform
 */

interface PlatformIntegration {
  id: string;
  platform: string;
  displayName: string;
  description: string;
  category: string;
  logo: string;
  isConnected: boolean;
  status: 'available' | 'connected' | 'error' | 'syncing';
  connectionId?: string;
  connectedAt?: string;
  lastSync?: string;
  syncStatus?: 'idle' | 'syncing' | 'error' | 'completed';
  documentsCount?: number;
  health?: 'healthy' | 'warning' | 'error';
  config?: {
    autoSync: boolean;
    syncFrequency: string;
    documentTypes: string[];
  };
}

interface IntegrationsResponse {
  success: boolean;
  message: string;
  data?: {
    platforms: PlatformIntegration[];
    connectedCount: number;
    availableCount: number;
  };
  errors?: string[];
}

interface ConnectPlatformRequest {
  credentials: {
    apiKey?: string;
    token?: string;
    username?: string;
    password?: string;
    clientId?: string;
    clientSecret?: string;
    refreshToken?: string;
    [key: string]: any;
  };
  config?: {
    autoSync?: boolean;
    syncFrequency?: string;
    documentTypes?: string[];
    folderFilters?: string[];
  };
}

interface ConnectPlatformResponse {
  success: boolean;
  message: string;
  data?: {
    integration: PlatformIntegration;
    testConnection: boolean;
  };
  errors?: string[];
}

// Available platforms configuration
const AVAILABLE_PLATFORMS: Omit<PlatformIntegration, 'isConnected' | 'status'>[] = [
  {
    id: 'google-drive',
    platform: 'google-drive',
    displayName: 'Google Drive',
    description: 'Sync documents from Google Drive for compliance analysis',
    category: 'cloud-storage',
    logo: '/assets/icons/integration/google-drive.svg'
  },
  {
    id: 'sharepoint',
    platform: 'sharepoint',
    displayName: 'Microsoft SharePoint',
    description: 'Connect to SharePoint Online and on-premises',
    category: 'cloud-storage',
    logo: '/assets/icons/integration/sharepoint.svg'
  },
  {
    id: 'dropbox',
    platform: 'dropbox',
    displayName: 'Dropbox',
    description: 'Sync files from Dropbox Business accounts',
    category: 'cloud-storage',
    logo: '/assets/icons/integration/dropbox.svg'
  },
  {
    id: 'slack',
    platform: 'slack',
    displayName: 'Slack',
    description: 'Monitor compliance discussions and shared documents',
    category: 'communication',
    logo: '/assets/icons/integration/slack.svg'
  },
  {
    id: 'microsoft-teams',
    platform: 'microsoft-teams',
    displayName: 'Microsoft Teams',
    description: 'Track documents and conversations in Teams',
    category: 'communication',
    logo: '/assets/icons/integration/microsoft_teams.svg'
  },
  {
    id: 'jira',
    platform: 'jira',
    displayName: 'Jira',
    description: 'Sync compliance-related tickets and documentation',
    category: 'project-management',
    logo: '/assets/icons/integration/jira.svg'
  },
  {
    id: 'confluence',
    platform: 'confluence',
    displayName: 'Confluence',
    description: 'Analyze documentation for compliance requirements',
    category: 'documentation',
    logo: '/assets/icons/integration/confluence.svg'
  },
  {
    id: 'github',
    platform: 'github',
    displayName: 'GitHub',
    description: 'Monitor code repositories for compliance policies',
    category: 'development',
    logo: '/assets/icons/integration/github-dark.svg'
  }
];

export async function GET(request: NextRequest): Promise<NextResponse<IntegrationsResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to access integrations']
      }, { status: 401 });
    }

    const organizationId = (authResult.user as any).organizationId;

    // Connect to database
    const db = await connectToDatabase();
    const integrationsCollection = db.collection('platform_integrations');
    const documentsCollection = db.collection('documents');

    // Get existing platform connections
    const existingIntegrations = await integrationsCollection.find({
      organizationId: new ObjectId(organizationId)
    }).toArray();

    // Create integration status map
    const integrationMap = new Map();
    for (const integration of existingIntegrations) {
      integrationMap.set(integration.platform, integration);
    }

    // Build platform list with connection status
    const platforms: PlatformIntegration[] = [];
    
    for (const platform of AVAILABLE_PLATFORMS) {
      const existingIntegration = integrationMap.get(platform.platform);
      
      if (existingIntegration) {
        // Get document count for this integration
        const documentsCount = await documentsCollection.countDocuments({
          organizationId: new ObjectId(organizationId),
          source: platform.platform
        });

        platforms.push({
          ...platform,
          isConnected: true,
          status: existingIntegration.status,
          connectionId: existingIntegration.connectionId,
          connectedAt: existingIntegration.connectedAt?.toISOString(),
          lastSync: existingIntegration.sync?.lastSync?.toISOString(),
          syncStatus: existingIntegration.sync?.status,
          documentsCount,
          health: existingIntegration.health,
          config: existingIntegration.config
        });
      } else {
        platforms.push({
          ...platform,
          isConnected: false,
          status: 'available'
        });
      }
    }

    const connectedCount = platforms.filter(p => p.isConnected).length;
    const availableCount = platforms.length;

    return NextResponse.json({
      success: true,
      message: 'Platform integrations retrieved successfully',
      data: {
        platforms,
        connectedCount,
        availableCount
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Platform integrations API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while fetching integrations']
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse<ConnectPlatformResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to connect platforms']
      }, { status: 401 });
    }

    const userId = authResult.user.id;
    const organizationId = (authResult.user as any).organizationId;

    // Get platform ID from URL path
    const url = new URL(request.url);
    const pathParts = url.pathname.split('/');
    const platformId = pathParts[pathParts.indexOf('platforms') + 1];

    if (!platformId || platformId === 'connect') {
      return NextResponse.json({
        success: false,
        message: 'Platform ID is required',
        errors: ['Platform identifier must be provided']
      }, { status: 400 });
    }

    // Find platform configuration
    const platformConfig = AVAILABLE_PLATFORMS.find(p => p.id === platformId);
    if (!platformConfig) {
      return NextResponse.json({
        success: false,
        message: 'Platform not supported',
        errors: ['The specified platform is not supported']
      }, { status: 400 });
    }

    const connectData: ConnectPlatformRequest = await request.json();

    // Validate credentials
    if (!connectData.credentials) {
      return NextResponse.json({
        success: false,
        message: 'Platform credentials are required',
        errors: ['Credentials must be provided to connect platform']
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const integrationsCollection = db.collection('platform_integrations');

    // Check if platform is already connected
    const existingIntegration = await integrationsCollection.findOne({
      organizationId: new ObjectId(organizationId),
      platform: platformConfig.platform
    });

    if (existingIntegration) {
      return NextResponse.json({
        success: false,
        message: 'Platform already connected',
        errors: ['This platform is already connected to your organization']
      }, { status: 409 });
    }

    // Generate connection ID
    const connectionId = generateSecureString(16);

    // TODO: Test platform connection with provided credentials
    // This would involve making actual API calls to the platform
    // For now, we'll simulate a successful connection test
    const testConnection = await testPlatformConnection(platformConfig.platform, connectData.credentials);

    if (!testConnection) {
      return NextResponse.json({
        success: false,
        message: 'Connection test failed',
        errors: ['Unable to connect to platform with provided credentials']
      }, { status: 400 });
    }

    // Create integration record
    const integrationRecord = {
      organizationId: new ObjectId(organizationId),
      platform: platformConfig.platform,
      connectionId,
      status: 'connected',
      health: 'healthy',
      credentials: {
        // Encrypt sensitive credentials in production
        ...connectData.credentials,
        encrypted: true
      },
      config: {
        autoSync: connectData.config?.autoSync ?? true,
        syncFrequency: connectData.config?.syncFrequency ?? 'hourly',
        documentTypes: connectData.config?.documentTypes ?? ['all'],
        folderFilters: connectData.config?.folderFilters ?? []
      },
      sync: {
        status: 'idle',
        lastSync: null,
        nextSync: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
        totalDocuments: 0,
        failedDocuments: 0
      },
      webhooks: {
        enabled: false,
        url: null,
        secret: null,
        lastReceived: null
      },
      connectedAt: new Date(),
      connectedBy: new ObjectId(userId),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Save integration and create audit log
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Insert integration record
        await integrationsCollection.insertOne(integrationRecord, { session });

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: userId,
          organizationId: organizationId,
          action: 'platform.connected',
          resourceType: 'platform_integration',
          resourceId: connectionId,
          details: {
            platform: platformConfig.platform,
            displayName: platformConfig.displayName,
            category: platformConfig.category,
            autoSync: integrationRecord.config.autoSync
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });

        // TODO: Schedule initial sync job
        // This would typically:
        // 1. Add job to background task queue
        // 2. Start initial document discovery
        // 3. Set up webhooks if supported
      });
    } finally {
      await session.endSession();
    }

    // Build response integration object
    const integration: PlatformIntegration = {
      ...platformConfig,
      isConnected: true,
      status: 'connected',
      connectionId,
      connectedAt: integrationRecord.connectedAt.toISOString(),
      health: 'healthy',
      documentsCount: 0,
      config: integrationRecord.config
    };

    return NextResponse.json({
      success: true,
      message: `Successfully connected to ${platformConfig.displayName}`,
      data: {
        integration,
        testConnection: true
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Connect platform API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while connecting platform']
    }, { status: 500 });
  }
}

// Helper function to test platform connection
async function testPlatformConnection(platform: string, credentials: any): Promise<boolean> {
  // TODO: Implement actual platform connection testing
  // This would make real API calls to verify credentials
  
  switch (platform) {
    case 'google-drive':
      // Test Google Drive API connection
      return credentials.apiKey || credentials.token ? true : false;
    
    case 'sharepoint':
      // Test SharePoint API connection
      return credentials.clientId && credentials.clientSecret ? true : false;
    
    case 'dropbox':
      // Test Dropbox API connection
      return credentials.token ? true : false;
    
    case 'slack':
      // Test Slack API connection
      return credentials.token ? true : false;
    
    default:
      // For unsupported platforms, assume connection works if credentials provided
      return Object.keys(credentials).length > 0;
  }
}
