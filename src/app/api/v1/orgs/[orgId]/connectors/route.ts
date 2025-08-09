import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const connectorsSchema = z.object({
  type: z.enum(['google_drive', 'confluence', 'github', 'slack', 'jira']),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  config: z.object({
    // OAuth configuration
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
    scopes: z.array(z.string()),
    redirectUri: z.string().url().optional(),
    
    // Platform-specific config
    baseUrl: z.string().url().optional(), // For self-hosted instances (GitHub Enterprise, Confluence)
    workspaceName: z.string().optional(), // For Slack
    projectKey: z.string().optional(), // For Jira
    driveId: z.string().optional(), // For specific Google Drive
    
    // Sync settings
    syncFrequency: z.enum(['manual', 'hourly', 'daily', 'weekly']).default('daily'),
    enableWebhooks: z.boolean().default(true),
    pollingFallback: z.boolean().default(true),
    
    // Content filters
    fileTypes: z.array(z.string()).optional(),
    paths: z.array(z.string()).optional(),
    excludePaths: z.array(z.string()).optional()
  })
});

/**
 * POST /api/v1/orgs/[orgId]/connectors
 * Create a new integration connector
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
    const validatedData = connectorsSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user has admin permissions for the organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    // Check if connector of this type already exists
    const existingConnector = await db.collection('connectors').findOne({
      orgId: new ObjectId(orgId),
      type: validatedData.type
    });

    if (existingConnector) {
      return NextResponse.json({
        error: `${validatedData.type} connector already exists`,
        hint: 'Use PUT to update existing connector or DELETE to remove it first'
      }, { status: 409 });
    }

    // Encrypt sensitive configuration data
    const encryptedConfig = await encryptConnectorConfig(validatedData.config);

    // Generate OAuth URLs and state
    const oauthData = await generateOAuthData(validatedData.type, validatedData.config);

    const connectorId = new ObjectId();
    const connectorRecord = {
      _id: connectorId,
      orgId: new ObjectId(orgId),
      type: validatedData.type,
      name: validatedData.name,
      description: validatedData.description || '',
      status: 'pending_auth', // pending_auth -> connected -> error -> disabled
      
      // OAuth configuration (encrypted)
      config: encryptedConfig,
      oauthState: oauthData.state,
      
      // Connection tracking
      lastConnected: null,
      lastSync: null,
      lastError: null,
      
      // Statistics
      stats: {
        documentsProcessed: 0,
        lastSyncDuration: 0,
        totalSyncs: 0,
        errorCount: 0
      },
      
      // Webhook configuration
      webhooks: {
        enabled: validatedData.config.enableWebhooks,
        endpoint: `/api/v1/webhooks/${connectorId.toString()}`,
        secret: generateWebhookSecret(),
        events: getDefaultWebhookEvents(validatedData.type)
      },
      
      createdBy: new ObjectId(userId),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('connectors').insertOne(connectorRecord);

    // Create event for activity feed
    const eventRecord = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      type: 'connector.created',
      title: 'Integration Added',
      description: `${validatedData.name} (${validatedData.type}) connector created`,
      entityType: 'connector',
      entityId: connectorId,
      timestamp: new Date(),
      severity: 'info',
      category: 'integration',
      metadata: {
        connectorType: validatedData.type,
        connectorName: validatedData.name
      },
      isRead: false,
      readBy: [],
      isSystem: false,
      visibility: 'org',
      relatedEvents: []
    };

    await db.collection('events').insertOne(eventRecord);

    // Log the action
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'connector.created',
      resourceType: 'connector',
      resourceId: connectorId.toString(),
      details: {
        type: validatedData.type,
        name: validatedData.name,
        enableWebhooks: validatedData.config.enableWebhooks
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        connectorId: connectorId.toString(),
        type: validatedData.type,
        name: validatedData.name,
        status: 'pending_auth',
        oauth: {
          authUrl: oauthData.authUrl,
          state: oauthData.state
        },
        webhooks: {
          endpoint: connectorRecord.webhooks.endpoint,
          events: connectorRecord.webhooks.events
        },
        nextSteps: {
          authorize: oauthData.authUrl,
          callback: `/api/v1/auth/oauth/callback/${validatedData.type}`,
          status: `/api/v1/orgs/${orgId}/connectors/${connectorId.toString()}`
        }
      }
    });

  } catch (error) {
    console.error('Connector creation error:', error);
    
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
 * GET /api/v1/orgs/[orgId]/connectors
 * List organization connectors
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
    const orgId = params.orgId;
    
    if (!userId || !orgId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const status = url.searchParams.get('status');

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Build filter
    const filter: any = { orgId: new ObjectId(orgId) };
    if (type) filter.type = type;
    if (status) filter.status = status;

    // Get connectors (excluding sensitive config)
    const connectors = await db.collection('connectors')
      .find(filter, {
        projection: {
          config: 0, // Exclude encrypted config
          oauthState: 0 // Exclude OAuth state
        }
      })
      .sort({ createdAt: -1 })
      .toArray();

    // Format response
    const formattedConnectors = connectors.map(connector => ({
      id: connector._id.toString(),
      type: connector.type,
      name: connector.name,
      description: connector.description,
      status: connector.status,
      lastConnected: connector.lastConnected?.toISOString(),
      lastSync: connector.lastSync?.toISOString(),
      lastError: connector.lastError,
      stats: connector.stats,
      webhooks: {
        enabled: connector.webhooks?.enabled || false,
        endpoint: connector.webhooks?.endpoint,
        events: connector.webhooks?.events || []
      },
      createdAt: connector.createdAt.toISOString(),
      updatedAt: connector.updatedAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      data: {
        connectors: formattedConnectors,
        totalCount: formattedConnectors.length,
        filters: { type, status }
      }
    });

  } catch (error) {
    console.error('Connectors listing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Generate OAuth authorization data
 */
async function generateOAuthData(
  type: string, 
  config: any
): Promise<{ authUrl: string; state: string }> {
  const state = generateRandomString(32);
  const baseUrls: Record<string, string> = {
    google_drive: 'https://accounts.google.com/o/oauth2/v2/auth',
    github: 'https://github.com/login/oauth/authorize',
    confluence: `${config.baseUrl || 'https://auth.atlassian.com'}/authorize`,
    slack: 'https://slack.com/oauth/v2/authorize',
    jira: `${config.baseUrl || 'https://auth.atlassian.com'}/authorize`
  };

  const authParams = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    scope: config.scopes.join(' '),
    state: state,
    redirect_uri: config.redirectUri || `${process.env.NEXTAUTH_URL}/api/v1/auth/oauth/callback/${type}`
  });

  return {
    authUrl: `${baseUrls[type]}?${authParams.toString()}`,
    state
  };
}

/**
 * Encrypt connector configuration
 */
async function encryptConnectorConfig(config: any): Promise<any> {
  // TODO: Implement actual encryption using crypto library
  // For now, we'll just mask sensitive fields
  const encryptedConfig = { ...config };
  
  if (encryptedConfig.clientSecret) {
    encryptedConfig.clientSecret = `encrypted:${Buffer.from(encryptedConfig.clientSecret).toString('base64')}`;
  }
  
  return encryptedConfig;
}

/**
 * Generate webhook secret
 */
function generateWebhookSecret(): string {
  return generateRandomString(64);
}

/**
 * Generate random string
 */
function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Get default webhook events for connector type
 */
function getDefaultWebhookEvents(type: string): string[] {
  const eventMap: Record<string, string[]> = {
    google_drive: ['file.created', 'file.updated', 'file.trashed'],
    github: ['push', 'pull_request', 'release'],
    confluence: ['page.created', 'page.updated', 'page.deleted'],
    slack: ['message.posted', 'file.shared'],
    jira: ['issue.created', 'issue.updated', 'issue.transitioned']
  };
  
  return eventMap[type] || [];
}
