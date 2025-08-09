import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const slackMessageSchema = z.object({
  channel: z.string().min(1), // Channel ID or #channel-name
  message: z.string().min(1).max(4000),
  thread_ts: z.string().optional(), // For replying to a thread
  attachments: z.array(z.object({
    title: z.string(),
    text: z.string().optional(),
    color: z.string().optional(),
    fields: z.array(z.object({
      title: z.string(),
      value: z.string(),
      short: z.boolean().optional()
    })).optional()
  })).optional(),
  blocks: z.array(z.any()).optional(), // Slack Block Kit format
  mentionUsers: z.array(z.string()).optional(), // User IDs to mention
  alertType: z.enum(['info', 'warning', 'critical', 'success']).default('info'),
  relatedDocuments: z.array(z.string()).optional(),
  relatedAnalysis: z.string().optional()
});

/**
 * POST /api/v1/integrations/slack/message
 * Send a Slack message for compliance alerts or notifications
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    const orgId = sessionUser.orgId;
    
    if (!userId || !orgId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = slackMessageSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has notification permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance', 'analyst'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get organization's Slack integration settings
    const slackConnector = await db.collection('connectors').findOne({
      orgId: new ObjectId(orgId),
      type: 'slack',
      status: 'connected'
    });

    if (!slackConnector) {
      return NextResponse.json({ 
        error: 'Slack integration not configured or not connected',
        hint: 'Please configure Slack integration in your organization settings'
      }, { status: 400 });
    }

    // Prepare Slack message with compliance formatting
    const formattedMessage = await formatComplianceMessage(
      validatedData, 
      slackConnector, 
      orgId, 
      db
    );

    // Send Slack message via API
    const slackResult = await sendSlackMessage(slackConnector, formattedMessage);
    
    if (!slackResult.success) {
      return NextResponse.json({
        error: 'Failed to send Slack message',
        details: slackResult.error
      }, { status: 500 });
    }

    // Create notification record in our system
    const notificationId = new ObjectId();
    const notificationRecord = {
      _id: notificationId,
      orgId: new ObjectId(orgId),
      title: `Slack Alert: ${validatedData.alertType}`,
      message: validatedData.message,
      type: 'slack_alert',
      alertType: validatedData.alertType,
      status: 'sent',
      createdBy: new ObjectId(userId),
      recipients: [
        {
          type: 'slack_channel',
          identifier: validatedData.channel,
          status: 'delivered',
          deliveredAt: new Date()
        }
      ],
      
      // Related entities
      relatedDocuments: validatedData.relatedDocuments?.map(id => new ObjectId(id)) || [],
      relatedAnalysis: validatedData.relatedAnalysis ? new ObjectId(validatedData.relatedAnalysis) : null,
      
      // Slack integration data
      externalIntegration: {
        platform: 'slack',
        channel: validatedData.channel,
        messageTs: slackResult.message.ts,
        permalink: slackResult.message.permalink,
        threadTs: validatedData.thread_ts || slackResult.message.ts
      },
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('notifications').insertOne(notificationRecord);

    // Create event for activity feed
    const eventRecord = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      type: 'notification.slack_sent',
      title: 'Slack Alert Sent',
      description: `${validatedData.alertType} alert sent to ${validatedData.channel}`,
      entityType: 'notification',
      entityId: notificationId,
      timestamp: new Date(),
      severity: validatedData.alertType === 'critical' ? 'high' : 
                validatedData.alertType === 'warning' ? 'medium' : 'info',
      category: 'integration',
      metadata: {
        platform: 'slack',
        channel: validatedData.channel,
        alertType: validatedData.alertType,
        messageTs: slackResult.message.ts
      },
      isRead: false,
      readBy: [],
      isSystem: true,
      visibility: 'org',
      relatedEvents: []
    };

    await db.collection('events').insertOne(eventRecord);

    // Log the integration action
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'integration.slack_message_sent',
      resourceType: 'notification',
      resourceId: notificationId.toString(),
      details: {
        channel: validatedData.channel,
        alertType: validatedData.alertType,
        messageTs: slackResult.message.ts
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        notificationId: notificationId.toString(),
        slack: {
          channel: validatedData.channel,
          messageTs: slackResult.message.ts,
          permalink: slackResult.message.permalink,
          threadTs: slackResult.message.threadTs
        },
        alertType: validatedData.alertType,
        deliveredAt: notificationRecord.createdAt.toISOString(),
        nextSteps: {
          view: `/api/v1/orgs/${orgId}/notifications/${notificationId.toString()}`,
          slackMessage: slackResult.message.permalink
        }
      }
    });

  } catch (error) {
    console.error('Slack message sending error:', error);
    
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
 * Format compliance message for Slack
 */
async function formatComplianceMessage(
  data: any,
  slackConnector: any,
  orgId: string,
  db: any
): Promise<any> {
  const alertColors: Record<string, string> = {
    critical: '#FF0000',
    warning: '#FFA500',
    info: '#0099CC',
    success: '#00AA00'
  };

  let formattedMessage = data.message;
  
  // Add user mentions
  if (data.mentionUsers?.length > 0) {
    const mentions = data.mentionUsers.map((userId: string) => `<@${userId}>`).join(' ');
    formattedMessage = `${mentions}\n${formattedMessage}`;
  }

  // Create rich attachment for compliance context
  const attachments = [...(data.attachments || [])];
  
  if (data.relatedDocuments?.length > 0 || data.relatedAnalysis) {
    const contextAttachment: any = {
      title: '📋 Related Compliance Context',
      color: alertColors[data.alertType] || alertColors.info,
      fields: []
    };

    // Add related documents
    if (data.relatedDocuments?.length > 0) {
      const docs = await db.collection('documents').find({
        _id: { $in: data.relatedDocuments.map((id: string) => new ObjectId(id)) }
      }).toArray();
      
      if (docs.length > 0) {
        contextAttachment.fields.push({
          title: 'Related Documents',
          value: docs.map((doc: any) => `• ${doc.title}`).join('\n'),
          short: false
        });
      }
    }

    // Add related analysis
    if (data.relatedAnalysis) {
      const analysis = await db.collection('document_analysis').findOne({
        _id: new ObjectId(data.relatedAnalysis)
      });
      
      if (analysis) {
        contextAttachment.fields.push({
          title: 'Analysis Report',
          value: `${analysis.title} (${analysis.status})`,
          short: true
        });
      }
    }

    if (contextAttachment.fields.length > 0) {
      attachments.push(contextAttachment);
    }
  }

  return {
    channel: data.channel,
    text: formattedMessage,
    thread_ts: data.thread_ts,
    attachments: attachments.length > 0 ? attachments : undefined,
    blocks: data.blocks
  };
}

/**
 * Send message to Slack via API
 */
async function sendSlackMessage(
  slackConnector: any,
  messageData: any
): Promise<{ success: boolean; message?: any; error?: string }> {
  try {
    // TODO: Implement actual Slack API integration
    // This would use the encrypted bot token from slackConnector
    
    // Mock Slack API response for demonstration
    const mockMessageTs = `${Date.now()}.${Math.floor(Math.random() * 1000000)}`;
    const mockPermalink = `https://your-workspace.slack.com/archives/${messageData.channel}/p${mockMessageTs.replace('.', '')}`;
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 500));
    
    // Simulate occasional failures (3% chance)
    if (Math.random() < 0.03) {
      return {
        success: false,
        error: 'Slack API rate limit exceeded. Please try again later.'
      };
    }
    
    const mockMessage = {
      ok: true,
      channel: messageData.channel,
      ts: mockMessageTs,
      permalink: mockPermalink,
      threadTs: messageData.thread_ts || mockMessageTs,
      text: messageData.text
    };
    
    return {
      success: true,
      message: mockMessage
    };
    
  } catch (error) {
    console.error('Slack API error:', error);
    return {
      success: false,
      error: 'Failed to communicate with Slack API'
    };
  }
}

/**
 * GET /api/v1/integrations/slack/channels
 * List available Slack channels
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    const orgId = sessionUser.orgId;
    
    if (!userId || !orgId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get organization's Slack integration
    const slackConnector = await db.collection('connectors').findOne({
      orgId: new ObjectId(orgId),
      type: 'slack',
      status: 'connected'
    });

    if (!slackConnector) {
      return NextResponse.json({ 
        error: 'Slack integration not configured',
        channels: []
      }, { status: 200 });
    }

    // TODO: Fetch actual channels from Slack API
    // Mock channel data for demonstration
    const mockChannels = [
      { id: 'C1234567890', name: 'compliance-alerts', is_private: false },
      { id: 'C2345678901', name: 'security-notifications', is_private: false },
      { id: 'C3456789012', name: 'audit-reports', is_private: true },
      { id: 'C4567890123', name: 'general', is_private: false }
    ];

    return NextResponse.json({
      success: true,
      data: {
        channels: mockChannels,
        workspace: slackConnector.config?.workspaceName || 'Your Workspace'
      }
    });

  } catch (error) {
    console.error('Slack channels listing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
