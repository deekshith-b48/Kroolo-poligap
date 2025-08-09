import { NextRequest, NextResponse } from 'next/server';

/**
 * Email Notification API
 * POST /api/email/send
 * 
 * Handles email notifications for compliance alerts and reports
 */

interface EmailRequest {
  type: 'compliance_alert' | 'weekly_report' | 'policy_update' | 'action_required';
  recipients: string[];
  data?: {
    complianceScore?: number;
    criticalIssues?: number;
    platform?: string;
    policyName?: string;
    actionItems?: Array<{
      title: string;
      priority: string;
      dueDate: string;
    }>;
  };
  userId?: string;
  organizationId?: string;
}

interface EmailTemplate {
  subject: string;
  htmlContent: string;
  textContent: string;
}

// Mock email templates
const emailTemplates: Record<string, EmailTemplate> = {
  compliance_alert: {
    subject: '🚨 Compliance Alert - Action Required',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">Compliance Alert</h2>
        <p>We've detected compliance issues that require your immediate attention.</p>
        <div style="background: #fef2f2; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3>Critical Issues Found: {{criticalIssues}}</h3>
          <p>Platform: {{platform}}</p>
          <p>Current Compliance Score: {{complianceScore}}%</p>
        </div>
        <p><a href="{{dashboardUrl}}" style="background: #dc2626; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Dashboard</a></p>
      </div>
    `,
    textContent: 'Compliance Alert: {{criticalIssues}} critical issues found on {{platform}}. Current score: {{complianceScore}}%. View dashboard: {{dashboardUrl}}'
  },
  
  weekly_report: {
    subject: '📊 Weekly Compliance Report',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #059669;">Weekly Compliance Report</h2>
        <p>Here's your weekly compliance summary:</p>
        <div style="background: #f0f9ff; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3>Overall Compliance Score: {{complianceScore}}%</h3>
          <p>Action Items: {{actionItemsCount}}</p>
          <p>Platforms Monitored: {{platformCount}}</p>
        </div>
        <div style="margin: 20px 0;">
          <h4>Action Items This Week:</h4>
          {{#actionItems}}
          <div style="border-left: 3px solid #3b82f6; padding-left: 10px; margin: 10px 0;">
            <strong>{{title}}</strong><br>
            Priority: {{priority}} | Due: {{dueDate}}
          </div>
          {{/actionItems}}
        </div>
        <p><a href="{{dashboardUrl}}" style="background: #059669; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Full Report</a></p>
      </div>
    `,
    textContent: 'Weekly Compliance Report: {{complianceScore}}% compliance score, {{actionItemsCount}} action items. View full report: {{dashboardUrl}}'
  },
  
  policy_update: {
    subject: '📋 Policy Update Notification',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #7c3aed;">Policy Update</h2>
        <p>A policy has been updated that may affect your compliance status:</p>
        <div style="background: #faf5ff; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3>{{policyName}}</h3>
          <p>Please review the updated requirements and ensure your documentation remains compliant.</p>
        </div>
        <p><a href="{{policyUrl}}" style="background: #7c3aed; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Review Policy</a></p>
      </div>
    `,
    textContent: 'Policy Update: {{policyName}} has been updated. Review at: {{policyUrl}}'
  },
  
  action_required: {
    subject: '⚡ Action Required - Compliance Issue',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #f59e0b;">Action Required</h2>
        <p>You have pending compliance actions that need attention:</p>
        <div style="background: #fffbeb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          {{#actionItems}}
          <div style="border-bottom: 1px solid #fcd34d; padding: 10px 0;">
            <strong>{{title}}</strong><br>
            Priority: <span style="color: {{#isHigh}}#dc2626{{/isHigh}}{{#isMedium}}#f59e0b{{/isMedium}}{{#isLow}}#059669{{/isLow}}">{{priority}}</span><br>
            Due: {{dueDate}}
          </div>
          {{/actionItems}}
        </div>
        <p><a href="{{actionsUrl}}" style="background: #f59e0b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Actions</a></p>
      </div>
    `,
    textContent: 'Action Required: You have {{actionItemsCount}} pending compliance actions. View details: {{actionsUrl}}'
  }
};

// Mock email sending queue
let emailQueue: Array<{
  id: string;
  type: string;
  recipients: string[];
  status: 'queued' | 'sending' | 'sent' | 'failed';
  createdAt: string;
  sentAt?: string;
}> = [];

export async function POST(request: NextRequest) {
  try {
    const body: EmailRequest = await request.json();
    
    // Validate request
    if (!body.type || !body.recipients || body.recipients.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Email type and recipients are required'
        },
        { status: 400 }
      );
    }

    // Validate email addresses
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalidEmails = body.recipients.filter(email => !emailRegex.test(email));
    
    if (invalidEmails.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid email addresses',
          invalidEmails
        },
        { status: 400 }
      );
    }

    // Get email template
    const template = emailTemplates[body.type];
    if (!template) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid email type',
          supportedTypes: Object.keys(emailTemplates)
        },
        { status: 400 }
      );
    }

    // Generate email ID
    const emailId = `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Process template with data
    const processedTemplate = processTemplate(template, body.data || {});

    // In production, you would:
    // 1. Authenticate user and validate organization access
    // 2. Check email sending limits and permissions
    // 3. Queue email with proper email service (SendGrid, AWS SES, etc.)
    // 4. Handle template rendering with actual template engine
    // 5. Track email delivery status
    // 6. Store email logs in database

    // Add to mock queue
    const queueItem = {
      id: emailId,
      type: body.type,
      recipients: body.recipients,
      status: 'queued' as const,
      createdAt: new Date().toISOString()
    };
    
    emailQueue.push(queueItem);

    // Simulate email sending
    setTimeout(() => {
      const item = emailQueue.find(e => e.id === emailId);
      if (item) {
        item.status = 'sending';
        
        setTimeout(() => {
          if (item) {
            item.status = 'sent';
            item.sentAt = new Date().toISOString();
          }
        }, 2000);
      }
    }, 1000);

    return NextResponse.json({
      success: true,
      data: {
        emailId,
        status: 'queued',
        recipients: body.recipients.length,
        type: body.type,
        estimatedDelivery: new Date(Date.now() + 30000).toISOString() // 30 seconds
      },
      message: 'Email queued successfully'
    });

  } catch (error) {
    console.error('Email sending error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to send email',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const emailId = searchParams.get('id');
    const status = searchParams.get('status');

    if (emailId) {
      // Get specific email status
      const email = emailQueue.find(e => e.id === emailId);
      
      if (!email) {
        return NextResponse.json(
          { success: false, error: 'Email not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: email
      });
    }

    // Filter by status if provided
    let filteredEmails = emailQueue;
    if (status) {
      filteredEmails = emailQueue.filter(e => e.status === status);
    }

    // Get recent emails (last 50)
    const recentEmails = filteredEmails
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);

    // Calculate summary stats
    const summary = {
      total: emailQueue.length,
      queued: emailQueue.filter(e => e.status === 'queued').length,
      sending: emailQueue.filter(e => e.status === 'sending').length,
      sent: emailQueue.filter(e => e.status === 'sent').length,
      failed: emailQueue.filter(e => e.status === 'failed').length
    };

    return NextResponse.json({
      success: true,
      data: recentEmails,
      summary
    });

  } catch (error) {
    console.error('Email status error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get email status',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

function processTemplate(template: EmailTemplate, data: any): EmailTemplate {
  // Simple template processing - in production use proper template engine
  let processedHtml = template.htmlContent;
  let processedText = template.textContent;
  let processedSubject = template.subject;

  // Replace placeholders
  Object.entries(data).forEach(([key, value]) => {
    const placeholder = `{{${key}}}`;
    const replacement = String(value || '');
    
    processedHtml = processedHtml.replace(new RegExp(placeholder, 'g'), replacement);
    processedText = processedText.replace(new RegExp(placeholder, 'g'), replacement);
    processedSubject = processedSubject.replace(new RegExp(placeholder, 'g'), replacement);
  });

  return {
    subject: processedSubject,
    htmlContent: processedHtml,
    textContent: processedText
  };
}
