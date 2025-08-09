import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const orgWebhookSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url(),
  events: z.array(z.enum([
    'analysis.completed',
    'analysis.failed',
    'document.uploaded',
    'document.analyzed',
    'compliance.gap_detected',
    'compliance.alert_triggered',
    'action.created',
    'action.completed',
    'connector.connected',
    'connector.error'
  ])),
  active: z.boolean().default(true),
  secret: z.string().min(16).optional(),
  headers: z.record(z.string()).optional(),
  retryConfig: z.object({
    maxRetries: z.number().min(0).max(10).default(3),
    retryDelay: z.number().min(100).max(60000).default(1000), // milliseconds
    backoffMultiplier: z.number().min(1).max(5).default(2)
  }).optional()
});

/**
 * POST /api/v1/orgs/[orgId]/webhooks
 * Create organization webhook endpoint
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
    const validatedData = orgWebhookSchema.parse(body);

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

    // Generate webhook secret if not provided
    const webhookSecret = validatedData.secret || generateWebhookSecret();

    // Test webhook endpoint
    const testResult = await testWebhookEndpoint(validatedData.url, webhookSecret);
    if (!testResult.success) {
      return NextResponse.json({
        error: 'Webhook endpoint test failed',
        details: testResult.error,
        hint: 'Please ensure your endpoint is accessible and returns a 200 status'
      }, { status: 400 });
    }

    const webhookId = new ObjectId();
    const webhookRecord = {
      _id: webhookId,
      orgId: new ObjectId(orgId),
      name: validatedData.name,
      url: validatedData.url,
      events: validatedData.events,
      active: validatedData.active,
      secret: webhookSecret,
      headers: validatedData.headers || {},
      
      retryConfig: {
        maxRetries: validatedData.retryConfig?.maxRetries || 3,
        retryDelay: validatedData.retryConfig?.retryDelay || 1000,
        backoffMultiplier: validatedData.retryConfig?.backoffMultiplier || 2
      },
      
      // Statistics
      stats: {
        totalDeliveries: 0,
        successfulDeliveries: 0,
        failedDeliveries: 0,
        lastDelivery: null,
        lastSuccess: null,
        lastFailure: null,
        averageResponseTime: 0
      },
      
      createdBy: new ObjectId(userId),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('organization_webhooks').insertOne(webhookRecord);

    // Create event for activity feed
    const eventRecord = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      type: 'webhook.created',
      title: 'Organization Webhook Created',
      description: `Webhook "${validatedData.name}" created for ${validatedData.events.length} event types`,
      entityType: 'webhook',
      entityId: webhookId,
      timestamp: new Date(),
      severity: 'info',
      category: 'configuration',
      metadata: {
        webhookName: validatedData.name,
        url: validatedData.url,
        events: validatedData.events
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
      action: 'webhook.created',
      resourceType: 'organization_webhook',
      resourceId: webhookId.toString(),
      details: {
        name: validatedData.name,
        url: validatedData.url,
        events: validatedData.events,
        active: validatedData.active
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        webhookId: webhookId.toString(),
        name: validatedData.name,
        url: validatedData.url,
        events: validatedData.events,
        active: validatedData.active,
        secret: webhookSecret,
        testResult: testResult,
        createdAt: webhookRecord.createdAt.toISOString(),
        nextSteps: {
          test: `/api/v1/orgs/${orgId}/webhooks/${webhookId.toString()}/test`,
          view: `/api/v1/orgs/${orgId}/webhooks/${webhookId.toString()}`,
          deliveries: `/api/v1/orgs/${orgId}/webhooks/${webhookId.toString()}/deliveries`
        }
      }
    });

  } catch (error) {
    console.error('Webhook creation error:', error);
    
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
 * GET /api/v1/orgs/[orgId]/webhooks
 * List organization webhooks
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
    const active = url.searchParams.get('active');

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
    if (active !== null) filter.active = active === 'true';

    // Get webhooks (excluding secrets for non-admin users)
    const isAdmin = user.roles?.includes('admin');
    const projection = isAdmin ? {} : { secret: 0 };

    const webhooks = await db.collection('organization_webhooks')
      .find(filter, { projection })
      .sort({ createdAt: -1 })
      .toArray();

    // Format response
    const formattedWebhooks = webhooks.map(webhook => ({
      id: webhook._id.toString(),
      name: webhook.name,
      url: webhook.url,
      events: webhook.events,
      active: webhook.active,
      secret: webhook.secret ? '••••••••' : undefined, // Mask secret
      headers: webhook.headers,
      retryConfig: webhook.retryConfig,
      stats: webhook.stats,
      createdAt: webhook.createdAt.toISOString(),
      updatedAt: webhook.updatedAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      data: {
        webhooks: formattedWebhooks,
        totalCount: formattedWebhooks.length,
        filters: { active }
      }
    });

  } catch (error) {
    console.error('Webhooks listing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Test webhook endpoint
 */
async function testWebhookEndpoint(
  url: string, 
  secret: string
): Promise<{ success: boolean; error?: string; responseTime?: number }> {
  try {
    const startTime = Date.now();
    
    // Create test payload
    const testPayload = {
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: {
        message: 'This is a test webhook delivery from Kroolo Compliance',
        test: true
      }
    };

    // Generate signature
    const crypto = require('crypto');
    const signature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(testPayload))
      .digest('hex');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Kroolo-Signature': `sha256=${signature}`,
        'X-Kroolo-Event': 'webhook.test',
        'User-Agent': 'Kroolo-Webhooks/1.0'
      },
      body: JSON.stringify(testPayload),
      signal: AbortSignal.timeout(10000) // 10 second timeout
    });

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
        responseTime
      };
    }

    return {
      success: true,
      responseTime
    };

  } catch (error) {
    console.error('Webhook test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Network error'
    };
  }
}

/**
 * Generate webhook secret
 */
function generateWebhookSecret(): string {
  const crypto = require('crypto');
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Trigger webhook for organization events
 * This function is called by other parts of the system when events occur
 */
export async function triggerOrganizationWebhook(
  orgId: string,
  eventType: string,
  eventData: any
): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    // Get active webhooks for this organization and event type
    const webhooks = await db.collection('organization_webhooks')
      .find({
        orgId: new ObjectId(orgId),
        active: true,
        events: eventType
      })
      .toArray();

    if (webhooks.length === 0) {
      return; // No webhooks to trigger
    }

    // Trigger each webhook
    const deliveryPromises = webhooks.map(webhook => 
      deliverWebhook(webhook, eventType, eventData, db)
    );

    await Promise.allSettled(deliveryPromises);

  } catch (error) {
    console.error('Failed to trigger organization webhooks:', error);
  }
}

/**
 * Deliver webhook to endpoint
 */
async function deliverWebhook(
  webhook: any,
  eventType: string,
  eventData: any,
  db: any
): Promise<void> {
  const deliveryId = new ObjectId();
  const startTime = Date.now();
  
  try {
    // Create delivery record
    const deliveryRecord = {
      _id: deliveryId,
      webhookId: webhook._id,
      orgId: webhook.orgId,
      eventType: eventType,
      url: webhook.url,
      
      // Request data
      request: {
        headers: {
          'Content-Type': 'application/json',
          'X-Kroolo-Event': eventType,
          'X-Kroolo-Delivery': deliveryId.toString(),
          ...webhook.headers
        },
        payload: eventData
      },
      
      // Will be filled after delivery attempt
      response: null,
      status: 'pending',
      attempts: 0,
      maxAttempts: webhook.retryConfig.maxRetries + 1,
      nextRetry: null,
      
      createdAt: new Date()
    };

    await db.collection('webhook_deliveries').insertOne(deliveryRecord);

    // Attempt delivery with retries
    await attemptWebhookDelivery(webhook, deliveryRecord, eventData, db);

  } catch (error) {
    console.error('Webhook delivery error:', error);
    
    // Update delivery record with error
    await db.collection('webhook_deliveries').updateOne(
      { _id: deliveryId },
      {
        $set: {
          status: 'failed',
          response: {
            error: error instanceof Error ? error.message : 'Unknown error',
            duration: Date.now() - startTime
          },
          updatedAt: new Date()
        }
      }
    );
  }
}

/**
 * Attempt webhook delivery with retries
 */
async function attemptWebhookDelivery(
  webhook: any,
  deliveryRecord: any,
  eventData: any,
  db: any
): Promise<void> {
  const crypto = require('crypto');
  
  for (let attempt = 0; attempt < deliveryRecord.maxAttempts; attempt++) {
    const startTime = Date.now();
    
    try {
      // Create payload
      const payload = {
        event: deliveryRecord.eventType,
        timestamp: new Date().toISOString(),
        delivery_id: deliveryRecord._id.toString(),
        data: eventData
      };

      // Generate signature
      const signature = crypto
        .createHmac('sha256', webhook.secret)
        .update(JSON.stringify(payload))
        .digest('hex');

      // Make request
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          ...deliveryRecord.request.headers,
          'X-Kroolo-Signature': `sha256=${signature}`,
          'X-Kroolo-Attempt': (attempt + 1).toString()
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000) // 30 second timeout
      });

      const duration = Date.now() - startTime;
      const responseText = await response.text();

      // Update delivery record
      await db.collection('webhook_deliveries').updateOne(
        { _id: deliveryRecord._id },
        {
          $set: {
            status: response.ok ? 'delivered' : 'failed',
            attempts: attempt + 1,
            response: {
              statusCode: response.status,
              statusText: response.statusText,
              headers: Object.fromEntries(response.headers.entries()),
              body: responseText.substring(0, 1000), // Limit response body storage
              duration: duration
            },
            updatedAt: new Date()
          }
        }
      );

      // Update webhook stats
      const statsUpdate = response.ok ? {
        $inc: { 
          'stats.totalDeliveries': 1,
          'stats.successfulDeliveries': 1
        },
        $set: {
          'stats.lastDelivery': new Date(),
          'stats.lastSuccess': new Date(),
          'stats.averageResponseTime': duration // Simplified average
        }
      } : {
        $inc: { 
          'stats.totalDeliveries': 1,
          'stats.failedDeliveries': 1
        },
        $set: {
          'stats.lastDelivery': new Date(),
          'stats.lastFailure': new Date()
        }
      };

      await db.collection('organization_webhooks').updateOne(
        { _id: webhook._id },
        statsUpdate
      );

      if (response.ok) {
        return; // Success, stop retrying
      }

      // If not successful and not the last attempt, schedule retry
      if (attempt < deliveryRecord.maxAttempts - 1) {
        const retryDelay = webhook.retryConfig.retryDelay * 
          Math.pow(webhook.retryConfig.backoffMultiplier, attempt);
        
        await db.collection('webhook_deliveries').updateOne(
          { _id: deliveryRecord._id },
          {
            $set: {
              nextRetry: new Date(Date.now() + retryDelay)
            }
          }
        );

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }

    } catch (error) {
      const duration = Date.now() - startTime;
      
      await db.collection('webhook_deliveries').updateOne(
        { _id: deliveryRecord._id },
        {
          $set: {
            status: 'failed',
            attempts: attempt + 1,
            response: {
              error: error instanceof Error ? error.message : 'Unknown error',
              duration: duration
            },
            updatedAt: new Date()
          }
        }
      );

      // If not the last attempt, wait before retry
      if (attempt < deliveryRecord.maxAttempts - 1) {
        const retryDelay = webhook.retryConfig.retryDelay * 
          Math.pow(webhook.retryConfig.backoffMultiplier, attempt);
        
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    }
  }
}
