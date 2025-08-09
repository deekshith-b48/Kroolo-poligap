import { NextRequest, NextResponse } from 'next/server';

/**
 * Platform Connection API
 * POST /api/platforms/connect
 * GET /api/platforms/status
 * PUT /api/platforms/configure
 * DELETE /api/platforms/disconnect
 * 
 * Manages platform integrations and connection status
 * Follows the comprehensive Poligap architecture specification
 */

interface PlatformConnectionRequest {
  platform: string;
  credentials?: {
    token?: string;
    apiKey?: string;
    webhookUrl?: string;
    oauthCode?: string;
    refreshToken?: string;
    encryptedCredentials?: string;
  };
  config?: {
    autoScanEnabled?: boolean;
    scanFrequency?: 'realtime' | 'hourly' | 'daily' | 'weekly';
    includePaths?: string[];
    excludePaths?: string[];
    webhooksEnabled?: boolean;
    documentTypes?: string[];
    maxFileSize?: number;
  };
  userId?: string;
  organizationId?: string;
}

interface PlatformStatus {
  platform: string;
  connected: boolean;
  lastSync?: string;
  documentsFound?: number;
  health: 'healthy' | 'warning' | 'error' | 'syncing';
  permissions: string[];
  config?: {
    webhooksEnabled?: boolean;
    autoScanEnabled?: boolean;
    scanFrequency?: string;
    includePaths?: string[];
    excludePaths?: string[];
    documentTypes?: string[];
    maxFileSize?: number;
  };
  metrics?: {
    documentsScanned?: number;
    documentsProcessed?: number;
    complianceIssuesFound?: number;
    lastSyncDuration?: number;
    errorCount?: number;
    avgProcessingTime?: number;
  };
  integration?: {
    webhookStatus?: 'active' | 'inactive' | 'error';
    apiQuotaUsed?: number;
    apiQuotaLimit?: number;
    rateLimitRemaining?: number;
    lastWebhookReceived?: string;
  };
}

// Mock platform connections storage
let platformConnections: Map<string, PlatformStatus> = new Map([
  ['github', {
    platform: 'github',
    connected: true,
    lastSync: new Date(Date.now() - 1800000).toISOString(), // 30 min ago
    documentsFound: 247,
    health: 'healthy',
    permissions: ['read:repo', 'read:org', 'read:user'],
    config: {
      webhooksEnabled: true,
      autoScanEnabled: true,
      scanFrequency: 'daily'
    }
  }],
  ['notion', {
    platform: 'notion',
    connected: true,
    lastSync: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
    documentsFound: 89,
    health: 'healthy',
    permissions: ['read', 'write'],
    config: {
      webhooksEnabled: false,
      autoScanEnabled: true,
      scanFrequency: 'weekly'
    }
  }],
  ['slack', {
    platform: 'slack',
    connected: false,
    health: 'error',
    permissions: [],
    config: {
      webhooksEnabled: false,
      autoScanEnabled: false
    }
  }],
  ['confluence', {
    platform: 'confluence',
    connected: true,
    lastSync: new Date(Date.now() - 7200000).toISOString(), // 2 hours ago
    documentsFound: 156,
    health: 'warning',
    permissions: ['read'],
    config: {
      webhooksEnabled: false,
      autoScanEnabled: true,
      scanFrequency: 'daily'
    }
  }],
  ['sharepoint', {
    platform: 'sharepoint',
    connected: false,
    health: 'error',
    permissions: [],
    config: {
      webhooksEnabled: false,
      autoScanEnabled: false
    }
  }]
]);

export async function POST(request: NextRequest) {
  try {
    const body: PlatformConnectionRequest = await request.json();
    
    // Validate request
    if (!body.platform) {
      return NextResponse.json(
        {
          success: false,
          error: 'Platform name is required'
        },
        { status: 400 }
      );
    }

    const supportedPlatforms = ['github', 'notion', 'slack', 'confluence', 'sharepoint', 'google-drive'];
    
    if (!supportedPlatforms.includes(body.platform)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported platform',
          supportedPlatforms
        },
        { status: 400 }
      );
    }

    // In production, you would:
    // 1. Authenticate user and validate organization access
    // 2. Validate platform credentials/OAuth tokens
    // 3. Test platform connection and permissions
    // 4. Store encrypted credentials in secure vault
    // 5. Set up webhooks if supported
    // 6. Trigger initial document scan

    // Simulate platform connection
    const connectionResult: PlatformStatus = {
      platform: body.platform,
      connected: true,
      lastSync: new Date().toISOString(),
      documentsFound: Math.floor(Math.random() * 300) + 50,
      health: 'healthy',
      permissions: getPlatformPermissions(body.platform),
      config: {
        webhooksEnabled: false,
        autoScanEnabled: true,
        scanFrequency: 'daily'
      }
    };

    // Store connection
    platformConnections.set(body.platform, connectionResult);

    return NextResponse.json({
      success: true,
      data: connectionResult,
      message: `Successfully connected to ${body.platform}`
    });

  } catch (error) {
    console.error('Platform connection error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to connect platform',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');
    const userId = searchParams.get('userId');

    if (platform) {
      // Get specific platform status
      const status = platformConnections.get(platform);
      
      if (!status) {
        return NextResponse.json(
          { success: false, error: 'Platform not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: status
      });
    }

    // Get all platform statuses
    const allStatuses = Array.from(platformConnections.values());
    
    // Calculate summary metrics
    const summary = {
      totalPlatforms: allStatuses.length,
      connectedPlatforms: allStatuses.filter(p => p.connected).length,
      totalDocuments: allStatuses.reduce((sum, p) => sum + (p.documentsFound || 0), 0),
      healthyPlatforms: allStatuses.filter(p => p.health === 'healthy').length,
      platformsWithIssues: allStatuses.filter(p => p.health !== 'healthy').length
    };

    return NextResponse.json({
      success: true,
      data: allStatuses,
      summary
    });

  } catch (error) {
    console.error('Platform status error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get platform status',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');

    if (!platform) {
      return NextResponse.json(
        { success: false, error: 'Platform name is required' },
        { status: 400 }
      );
    }

    const connection = platformConnections.get(platform);
    
    if (!connection) {
      return NextResponse.json(
        { success: false, error: 'Platform connection not found' },
        { status: 404 }
      );
    }

    // In production, you would:
    // 1. Revoke OAuth tokens
    // 2. Remove webhooks
    // 3. Delete stored credentials
    // 4. Clean up cached documents
    // 5. Update database records

    // Remove connection
    platformConnections.delete(platform);

    return NextResponse.json({
      success: true,
      message: `Successfully disconnected from ${platform}`
    });

  } catch (error) {
    console.error('Platform disconnection error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to disconnect platform',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

function getPlatformPermissions(platform: string): string[] {
  const permissionMap: Record<string, string[]> = {
    github: ['read:repo', 'read:org', 'read:user'],
    notion: ['read', 'write'],
    slack: ['channels:read', 'files:read', 'users:read'],
    confluence: ['read', 'search'],
    sharepoint: ['Files.Read.All', 'Sites.Read.All'],
    'google-drive': ['drive.readonly', 'drive.metadata.readonly']
  };
  
  return permissionMap[platform] || [];
}
