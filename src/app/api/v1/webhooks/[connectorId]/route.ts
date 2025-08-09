import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import crypto from 'crypto';

/**
 * POST /api/v1/webhooks/[connectorId]
 * Handle webhooks from external platforms
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { connectorId: string } }
) {
  try {
    const connectorId = params.connectorId;
    
    if (!connectorId || !ObjectId.isValid(connectorId)) {
      return NextResponse.json({ error: 'Invalid connector ID' }, { status: 400 });
    }

    const db = await connectToDatabase();
    
    // Get connector configuration
    const connector = await db.collection('connectors').findOne({
      _id: new ObjectId(connectorId),
      status: 'connected'
    });

    if (!connector) {
      return NextResponse.json({ error: 'Connector not found or not connected' }, { status: 404 });
    }

    if (!connector.webhooks?.enabled) {
      return NextResponse.json({ error: 'Webhooks not enabled for this connector' }, { status: 400 });
    }

    // Get webhook payload
    const body = await request.text();
    const headers = Object.fromEntries(request.headers.entries());

    // Verify webhook signature
    const signatureValid = await verifyWebhookSignature(
      connector.type,
      body,
      headers,
      connector.webhooks.secret
    );

    if (!signatureValid) {
      console.error('Invalid webhook signature for connector:', connectorId);
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // Parse webhook payload
    let webhookData;
    try {
      webhookData = JSON.parse(body);
    } catch (error) {
      console.error('Invalid webhook JSON:', error);
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    // Process webhook based on platform
    const processingResult = await processWebhook(
      connector,
      webhookData,
      headers
    );

    if (!processingResult.success) {
      console.error('Webhook processing failed:', processingResult.error);
      return NextResponse.json({ 
        error: 'Processing failed',
        details: processingResult.error 
      }, { status: 500 });
    }

    // Create webhook event record
    const webhookEventId = new ObjectId();
    const webhookEvent = {
      _id: webhookEventId,
      connectorId: new ObjectId(connectorId),
      orgId: connector.orgId,
      platform: connector.type,
      eventType: processingResult.eventType,
      
      // Payload data (sanitized)
      payload: {
        headers: sanitizeHeaders(headers),
        data: sanitizeWebhookData(webhookData)
      },
      
      // Processing results
      processed: true,
      processedAt: new Date(),
      documentsAffected: processingResult.documentsAffected || [],
      actionsTriggered: processingResult.actionsTriggered || [],
      
      createdAt: new Date()
    };

    await db.collection('webhook_events').insertOne(webhookEvent);

    // Update connector stats
    await db.collection('connectors').updateOne(
      { _id: new ObjectId(connectorId) },
      {
        $inc: { 'stats.webhooksReceived': 1 },
        $set: { 
          lastWebhook: new Date(),
          updatedAt: new Date()
        }
      }
    );

    // Create activity event if significant
    if (processingResult.createEvent) {
      const activityEvent = {
        _id: new ObjectId(),
        orgId: connector.orgId,
        userId: null, // System event
        type: `webhook.${processingResult.eventType}`,
        title: processingResult.eventTitle || `${connector.type} Webhook`,
        description: processingResult.eventDescription || `Webhook received from ${connector.name}`,
        entityType: 'webhook',
        entityId: webhookEventId,
        timestamp: new Date(),
        severity: processingResult.severity || 'info',
        category: 'integration',
        metadata: {
          platform: connector.type,
          connectorName: connector.name,
          eventType: processingResult.eventType,
          documentsCount: processingResult.documentsAffected?.length || 0
        },
        isRead: false,
        readBy: [],
        isSystem: true,
        visibility: 'org',
        relatedEvents: []
      };

      await db.collection('events').insertOne(activityEvent);
    }

    // Log the webhook processing
    await auditLog({
      orgId: connector.orgId.toString(),
      userId: 'system', // System action
      action: 'webhook.processed',
      resourceType: 'webhook_event',
      resourceId: webhookEventId.toString(),
      details: {
        platform: connector.type,
        connectorId: connectorId,
        eventType: processingResult.eventType,
        documentsAffected: processingResult.documentsAffected?.length || 0
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'webhook'
    });

    return NextResponse.json({
      success: true,
      data: {
        eventId: webhookEventId.toString(),
        eventType: processingResult.eventType,
        processed: true,
        documentsAffected: processingResult.documentsAffected?.length || 0,
        actionsTriggered: processingResult.actionsTriggered?.length || 0
      }
    });

  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Verify webhook signature based on platform
 */
async function verifyWebhookSignature(
  platform: string,
  body: string,
  headers: Record<string, string>,
  secret: string
): Promise<boolean> {
  try {
    switch (platform) {
      case 'github':
        const githubSignature = headers['x-hub-signature-256'];
        if (!githubSignature) return false;
        
        const githubHash = crypto
          .createHmac('sha256', secret)
          .update(body)
          .digest('hex');
        
        return githubSignature === `sha256=${githubHash}`;

      case 'slack':
        const slackSignature = headers['x-slack-signature'];
        const slackTimestamp = headers['x-slack-request-timestamp'];
        
        if (!slackSignature || !slackTimestamp) return false;
        
        // Check timestamp to prevent replay attacks
        const currentTime = Math.floor(Date.now() / 1000);
        if (Math.abs(currentTime - parseInt(slackTimestamp)) > 300) return false;
        
        const slackBaseString = `v0:${slackTimestamp}:${body}`;
        const slackHash = crypto
          .createHmac('sha256', secret)
          .update(slackBaseString)
          .digest('hex');
        
        return slackSignature === `v0=${slackHash}`;

      case 'confluence':
      case 'jira':
        // Atlassian webhooks use different verification
        const atlassianSignature = headers['x-atlassian-webhook-identifier'];
        return atlassianSignature === secret; // Simplified verification

      case 'google_drive':
        // Google doesn't use signatures, relies on channel tokens
        return true; // TODO: Implement proper Google verification

      default:
        console.warn('No signature verification for platform:', platform);
        return true; // Allow unverified platforms for now
    }
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

/**
 * Process webhook data based on platform
 */
async function processWebhook(
  connector: any,
  webhookData: any,
  headers: Record<string, string>
): Promise<{
  success: boolean;
  error?: string;
  eventType: string;
  documentsAffected?: string[];
  actionsTriggered?: string[];
  createEvent?: boolean;
  eventTitle?: string;
  eventDescription?: string;
  severity?: string;
}> {
  try {
    const platform = connector.type;
    const db = await connectToDatabase();

    switch (platform) {
      case 'github':
        return await processGitHubWebhook(connector, webhookData, headers, db);
      
      case 'google_drive':
        return await processGoogleDriveWebhook(connector, webhookData, headers, db);
      
      case 'slack':
        return await processSlackWebhook(connector, webhookData, headers, db);
      
      case 'confluence':
        return await processConfluenceWebhook(connector, webhookData, headers, db);
      
      case 'jira':
        return await processJiraWebhook(connector, webhookData, headers, db);
      
      default:
        return {
          success: false,
          error: `Unsupported platform: ${platform}`,
          eventType: 'unknown'
        };
    }
  } catch (error) {
    console.error('Webhook processing error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      eventType: 'error'
    };
  }
}

/**
 * Process GitHub webhook
 */
async function processGitHubWebhook(
  connector: any,
  data: any,
  headers: Record<string, string>,
  db: any
): Promise<any> {
  const eventType = headers['x-github-event'] || 'unknown';
  
  switch (eventType) {
    case 'push':
      // Handle code changes - trigger re-analysis of affected documents
      const documentsToReanalyze = await findDocumentsToReanalyze(
        connector.orgId,
        data.commits || [],
        db
      );
      
      return {
        success: true,
        eventType: 'code_push',
        documentsAffected: documentsToReanalyze,
        createEvent: documentsToReanalyze.length > 0,
        eventTitle: 'Code Changes Detected',
        eventDescription: `${data.commits?.length || 0} commits pushed to ${data.repository?.name}`,
        severity: 'info'
      };

    case 'pull_request':
      if (data.action === 'opened' || data.action === 'synchronize') {
        return {
          success: true,
          eventType: 'pull_request_updated',
          createEvent: true,
          eventTitle: 'Pull Request Updated',
          eventDescription: `PR #${data.pull_request?.number} ${data.action} in ${data.repository?.name}`,
          severity: 'info'
        };
      }
      break;

    default:
      return {
        success: true,
        eventType: eventType,
        createEvent: false
      };
  }

  return {
    success: true,
    eventType: eventType,
    createEvent: false
  };
}

/**
 * Process Google Drive webhook
 */
async function processGoogleDriveWebhook(
  connector: any,
  data: any,
  headers: Record<string, string>,
  db: any
): Promise<any> {
  // Google Drive sends minimal data, need to fetch details
  const fileId = data.id;
  
  if (fileId) {
    // TODO: Fetch file details using Drive API
    // Schedule document re-processing
    
    return {
      success: true,
      eventType: 'file_changed',
      documentsAffected: [fileId],
      createEvent: true,
      eventTitle: 'Drive File Updated',
      eventDescription: `File modified in Google Drive`,
      severity: 'info'
    };
  }

  return {
    success: true,
    eventType: 'drive_notification',
    createEvent: false
  };
}

/**
 * Process Slack webhook
 */
async function processSlackWebhook(
  connector: any,
  data: any,
  headers: Record<string, string>,
  db: any
): Promise<any> {
  if (data.type === 'url_verification') {
    // Slack verification challenge
    return {
      success: true,
      eventType: 'verification',
      createEvent: false
    };
  }

  return {
    success: true,
    eventType: data.type || 'message',
    createEvent: false
  };
}

/**
 * Process Confluence webhook
 */
async function processConfluenceWebhook(
  connector: any,
  data: any,
  headers: Record<string, string>,
  db: any
): Promise<any> {
  const eventType = data.eventType || 'unknown';
  
  if (eventType.includes('page_')) {
    const pageId = data.page?.id;
    
    return {
      success: true,
      eventType: 'page_updated',
      documentsAffected: pageId ? [pageId] : [],
      createEvent: true,
      eventTitle: 'Confluence Page Updated',
      eventDescription: `Page "${data.page?.title}" was ${eventType.replace('page_', '')}`,
      severity: 'info'
    };
  }

  return {
    success: true,
    eventType: eventType,
    createEvent: false
  };
}

/**
 * Process Jira webhook
 */
async function processJiraWebhook(
  connector: any,
  data: any,
  headers: Record<string, string>,
  db: any
): Promise<any> {
  const eventType = data.webhookEvent || 'unknown';
  
  if (eventType.includes('issue_')) {
    const issueKey = data.issue?.key;
    
    return {
      success: true,
      eventType: 'issue_updated',
      createEvent: true,
      eventTitle: 'Jira Issue Updated',
      eventDescription: `Issue ${issueKey} was ${eventType.replace('jira:issue_', '')}`,
      severity: 'info'
    };
  }

  return {
    success: true,
    eventType: eventType,
    createEvent: false
  };
}

/**
 * Find documents that need re-analysis based on code changes
 */
async function findDocumentsToReanalyze(
  orgId: ObjectId,
  commits: any[],
  db: any
): Promise<string[]> {
  // TODO: Implement logic to find related documents
  // This could look at:
  // - File paths mentioned in commits
  // - Documentation files in the same repo
  // - Configuration files that might affect compliance
  
  return []; // Return empty for now
}

/**
 * Sanitize headers for storage
 */
function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const sensitive = ['authorization', 'x-slack-signature', 'x-hub-signature-256'];
  const sanitized: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(headers)) {
    if (sensitive.includes(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * Sanitize webhook data for storage
 */
function sanitizeWebhookData(data: any): any {
  // Create a deep copy and remove sensitive fields
  const sanitized = JSON.parse(JSON.stringify(data));
  
  // Remove common sensitive fields
  const sensitiveFields = ['token', 'secret', 'password', 'key', 'credentials'];
  
  function removeSensitiveFields(obj: any): void {
    if (typeof obj === 'object' && obj !== null) {
      for (const field of sensitiveFields) {
        if (field in obj) {
          obj[field] = '[REDACTED]';
        }
      }
      
      for (const value of Object.values(obj)) {
        if (typeof value === 'object') {
          removeSensitiveFields(value);
        }
      }
    }
  }
  
  removeSensitiveFields(sanitized);
  return sanitized;
}
