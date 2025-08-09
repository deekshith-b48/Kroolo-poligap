import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const jiraTicketSchema = z.object({
  summary: z.string().min(1).max(255),
  description: z.string().min(1).max(10000),
  issueType: z.string().default('Task'),
  priority: z.enum(['Highest', 'High', 'Medium', 'Low', 'Lowest']).default('Medium'),
  assignee: z.string().optional(),
  labels: z.array(z.string()).optional(),
  relatedDocuments: z.array(z.string()).optional(),
  relatedAnalysis: z.string().optional(),
  dueDate: z.string().optional(), // ISO date string
  customFields: z.record(z.any()).optional()
});

/**
 * POST /api/v1/integrations/jira/tickets
 * Create a Jira ticket from compliance gap or recommendation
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
    const validatedData = jiraTicketSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization and has integration permissions
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId),
      roles: { $in: ['admin', 'compliance'] }
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get organization's Jira integration settings
    const jiraConnector = await db.collection('connectors').findOne({
      orgId: new ObjectId(orgId),
      type: 'jira',
      status: 'connected'
    });

    if (!jiraConnector) {
      return NextResponse.json({ 
        error: 'Jira integration not configured or not connected',
        hint: 'Please configure Jira integration in your organization settings'
      }, { status: 400 });
    }

    // Create Jira ticket via API
    const jiraResult = await createJiraTicket(jiraConnector, validatedData);
    
    if (!jiraResult.success) {
      return NextResponse.json({
        error: 'Failed to create Jira ticket',
        details: jiraResult.error
      }, { status: 500 });
    }

    // Create action record in our system
    const actionId = new ObjectId();
    const actionRecord = {
      _id: actionId,
      orgId: new ObjectId(orgId),
      title: validatedData.summary,
      description: validatedData.description,
      type: 'compliance_gap',
      status: 'in_progress',
      priority: validatedData.priority.toLowerCase(),
      assignedTo: validatedData.assignee ? new ObjectId(validatedData.assignee) : null,
      createdBy: new ObjectId(userId),
      dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null,
      relatedDocuments: validatedData.relatedDocuments?.map(id => new ObjectId(id)) || [],
      relatedAnalysis: validatedData.relatedAnalysis ? new ObjectId(validatedData.relatedAnalysis) : null,
      tags: validatedData.labels || [],
      
      // Jira integration data
      externalIntegration: {
        platform: 'jira',
        externalId: jiraResult.ticket.key,
        externalUrl: jiraResult.ticket.url,
        status: jiraResult.ticket.status,
        lastSynced: new Date()
      },
      
      comments: [],
      attachments: [],
      workflow: {
        currentStep: 'created',
        steps: [
          {
            id: 'created',
            name: 'Created',
            status: 'completed',
            assignedTo: new ObjectId(userId),
            completedAt: new Date()
          },
          {
            id: 'in_progress',
            name: 'In Progress',
            status: 'pending',
            assignedTo: validatedData.assignee ? new ObjectId(validatedData.assignee) : null
          }
        ]
      },
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('actions').insertOne(actionRecord);

    // Create event for activity feed
    const eventRecord = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      type: 'action.jira_ticket_created',
      title: 'Jira Ticket Created',
      description: `${validatedData.summary} created in Jira (${jiraResult.ticket.key})`,
      entityType: 'action',
      entityId: actionId,
      timestamp: new Date(),
      severity: 'info',
      category: 'integration',
      metadata: {
        platform: 'jira',
        ticketKey: jiraResult.ticket.key,
        ticketUrl: jiraResult.ticket.url
      },
      isRead: false,
      readBy: [],
      isSystem: false,
      visibility: 'org',
      relatedEvents: []
    };

    await db.collection('events').insertOne(eventRecord);

    // Log the integration action
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'integration.jira_ticket_created',
      resourceType: 'action',
      resourceId: actionId.toString(),
      details: {
        summary: validatedData.summary,
        jiraKey: jiraResult.ticket.key,
        priority: validatedData.priority,
        assignee: validatedData.assignee
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        actionId: actionId.toString(),
        jira: {
          ticketKey: jiraResult.ticket.key,
          ticketUrl: jiraResult.ticket.url,
          status: jiraResult.ticket.status
        },
        title: validatedData.summary,
        priority: validatedData.priority,
        createdAt: actionRecord.createdAt.toISOString(),
        nextSteps: {
          view: `/api/v1/orgs/${orgId}/actions/${actionId.toString()}`,
          jiraTicket: jiraResult.ticket.url
        }
      }
    });

  } catch (error) {
    console.error('Jira ticket creation error:', error);
    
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
 * Create Jira ticket via API
 */
async function createJiraTicket(
  jiraConnector: any,
  ticketData: any
): Promise<{ success: boolean; ticket?: any; error?: string }> {
  try {
    // TODO: Implement actual Jira API integration
    // This would use the encrypted credentials from jiraConnector
    
    // Mock Jira API response for demonstration
    const mockTicketKey = `COMP-${Math.floor(Math.random() * 10000)}`;
    const mockJiraUrl = jiraConnector.config?.baseUrl || 'https://your-org.atlassian.net';
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));
    
    // Simulate occasional failures (5% chance)
    if (Math.random() < 0.05) {
      return {
        success: false,
        error: 'Jira API rate limit exceeded. Please try again later.'
      };
    }
    
    const mockTicket = {
      key: mockTicketKey,
      id: `${Math.floor(Math.random() * 100000)}`,
      url: `${mockJiraUrl}/browse/${mockTicketKey}`,
      status: 'To Do',
      summary: ticketData.summary,
      description: ticketData.description,
      issueType: ticketData.issueType,
      priority: ticketData.priority,
      assignee: ticketData.assignee,
      created: new Date().toISOString(),
      updated: new Date().toISOString()
    };
    
    return {
      success: true,
      ticket: mockTicket
    };
    
  } catch (error) {
    console.error('Jira API error:', error);
    return {
      success: false,
      error: 'Failed to communicate with Jira API'
    };
  }
}

/**
 * GET /api/v1/integrations/jira/tickets
 * List Jira tickets for the organization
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

    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const assignee = url.searchParams.get('assignee');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Build filter for actions with Jira integration
    const filter: any = {
      orgId: new ObjectId(orgId),
      'externalIntegration.platform': 'jira'
    };

    if (status) filter.status = status;
    if (assignee) filter.assignedTo = new ObjectId(assignee);

    // Get actions with Jira tickets
    const actions = await db.collection('actions')
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    // Format response
    const formattedActions = actions.map(action => ({
      id: action._id.toString(),
      title: action.title,
      description: action.description,
      status: action.status,
      priority: action.priority,
      createdAt: action.createdAt.toISOString(),
      jira: {
        ticketKey: action.externalIntegration.externalId,
        ticketUrl: action.externalIntegration.externalUrl,
        status: action.externalIntegration.status,
        lastSynced: action.externalIntegration.lastSynced?.toISOString()
      }
    }));

    return NextResponse.json({
      success: true,
      data: {
        tickets: formattedActions,
        totalCount: formattedActions.length,
        filters: {
          status,
          assignee
        }
      }
    });

  } catch (error) {
    console.error('Jira tickets listing error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}
