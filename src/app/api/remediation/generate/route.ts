import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/database';
import { ObjectId } from 'mongodb';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { 
      gapId, 
      framework, 
      organizationId,
      requirements 
    } = await request.json();

    if (!gapId && !requirements) {
      return NextResponse.json({ error: 'Gap ID or requirements must be provided' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    
    let gapData;
    
    if (gapId) {
      // Get specific gap data
      const analysis = await db.collection('compliance_analyses')
        .findOne({ 
          organizationId,
          'gaps.id': gapId 
        });
        
      if (!analysis) {
        return NextResponse.json({ error: 'Gap not found' }, { status: 404 });
      }
      
      gapData = analysis.gaps.find((g: any) => g.id === gapId);
    }

    // Generate remediation plan
    const remediationPlan = await generateRemediationPlan(gapData || { requirements }, framework);
    
    // Store remediation plan
    const plan = {
      gapId,
      organizationId,
      framework,
      title: remediationPlan.title,
      description: remediationPlan.description,
      priority: remediationPlan.priority,
      estimatedEffort: remediationPlan.estimatedEffort,
      timeline: remediationPlan.timeline,
      phases: remediationPlan.phases,
      resources: remediationPlan.resources,
      risks: remediationPlan.risks,
      successCriteria: remediationPlan.successCriteria,
      createdBy: session.user.email,
      createdAt: new Date(),
      status: 'draft',
      version: '1.0'
    };

    const result = await db.collection('remediation_plans').insertOne(plan);

    return NextResponse.json({
      success: true,
      planId: result.insertedId,
      ...remediationPlan
    });

  } catch (error) {
    console.error('Remediation plan generation error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId');
    const planId = searchParams.get('planId');
    
    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    
    if (planId) {
      // Get specific plan
      const plan = await db.collection('remediation_plans')
        .findOne({ _id: new ObjectId(planId), organizationId });
        
      if (!plan) {
        return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
      }
      
      return NextResponse.json({ plan });
    } else {
      // Get all plans for organization
      const plans = await db.collection('remediation_plans')
        .find({ organizationId })
        .sort({ createdAt: -1 })
        .toArray();
        
      return NextResponse.json({ plans });
    }

  } catch (error) {
    console.error('Get remediation plans error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

async function generateRemediationPlan(gapData: any, framework: string) {
  // In a real implementation, this would use AI/ML to generate
  // comprehensive remediation plans based on:
  // - Gap analysis results
  // - Industry best practices
  // - Regulatory requirements
  // - Organization context
  
  const planTemplates = {
    'Data Processing Record Maintenance': {
      title: 'Comprehensive Data Processing Records Implementation',
      description: 'Establish a systematic approach to documenting all data processing activities in compliance with GDPR Article 30',
      priority: 'high',
      estimatedEffort: '3-4 weeks',
      timeline: '30 days',
      phases: [
        {
          name: 'Assessment & Planning',
          duration: '1 week',
          tasks: [
            'Audit current data processing activities',
            'Identify gaps in existing documentation',
            'Define documentation templates and standards',
            'Assign responsibilities to team members'
          ],
          deliverables: [
            'Data processing inventory',
            'Gap analysis report',
            'Documentation templates',
            'Project plan and timeline'
          ]
        },
        {
          name: 'Documentation Creation',
          duration: '2 weeks',
          tasks: [
            'Document all processing activities',
            'Define lawful basis for each activity',
            'Map data flows and third-party processors',
            'Create retention schedules'
          ],
          deliverables: [
            'Completed processing records',
            'Data flow diagrams',
            'Third-party processor inventory',
            'Retention policy documentation'
          ]
        },
        {
          name: 'Review & Implementation',
          duration: '1 week',
          tasks: [
            'Legal review of documentation',
            'Stakeholder approval process',
            'Staff training on new procedures',
            'Establish ongoing maintenance process'
          ],
          deliverables: [
            'Approved documentation set',
            'Training materials',
            'Maintenance procedures',
            'Compliance verification report'
          ]
        }
      ],
      resources: [
        {
          role: 'Data Protection Officer',
          allocation: '50%',
          duration: '4 weeks'
        },
        {
          role: 'Legal Counsel',
          allocation: '25%',
          duration: '2 weeks'
        },
        {
          role: 'IT Manager',
          allocation: '30%',
          duration: '3 weeks'
        },
        {
          role: 'Business Analysts',
          allocation: '40%',
          duration: '3 weeks'
        }
      ],
      risks: [
        {
          risk: 'Incomplete identification of processing activities',
          impact: 'high',
          probability: 'medium',
          mitigation: 'Conduct thorough departmental interviews and system audits'
        },
        {
          risk: 'Resistance from departments to documentation requirements',
          impact: 'medium',
          probability: 'medium',
          mitigation: 'Early stakeholder engagement and clear communication of benefits'
        },
        {
          risk: 'Documentation becomes outdated quickly',
          impact: 'high',
          probability: 'high',
          mitigation: 'Implement automated monitoring and regular review cycles'
        }
      ],
      successCriteria: [
        'All data processing activities documented according to Article 30',
        'Documentation approved by legal counsel',
        'Staff trained on maintenance procedures',
        'Regular review process established',
        'Compliance verification completed'
      ]
    }
  };

  // Default plan if no specific template
  const defaultPlan = {
    title: `${framework} Compliance Remediation Plan`,
    description: 'Comprehensive plan to address identified compliance gaps',
    priority: gapData?.severity || 'medium',
    estimatedEffort: gapData?.effort || '2-4 weeks',
    timeline: gapData?.timeline || '30 days',
    phases: [
      {
        name: 'Assessment',
        duration: '1 week',
        tasks: [
          'Analyze current state',
          'Define target state',
          'Identify required changes',
          'Plan implementation approach'
        ],
        deliverables: [
          'Gap analysis report',
          'Implementation plan',
          'Resource requirements',
          'Risk assessment'
        ]
      },
      {
        name: 'Implementation',
        duration: '2-3 weeks',
        tasks: [
          'Execute planned changes',
          'Update policies and procedures',
          'Train relevant staff',
          'Monitor progress'
        ],
        deliverables: [
          'Updated documentation',
          'Training materials',
          'Implementation logs',
          'Progress reports'
        ]
      },
      {
        name: 'Validation',
        duration: '1 week',
        tasks: [
          'Test implemented changes',
          'Verify compliance',
          'Document results',
          'Plan ongoing monitoring'
        ],
        deliverables: [
          'Test results',
          'Compliance verification',
          'Final documentation',
          'Monitoring plan'
        ]
      }
    ],
    resources: [
      {
        role: 'Project Manager',
        allocation: '50%',
        duration: '4 weeks'
      },
      {
        role: 'Subject Matter Expert',
        allocation: '75%',
        duration: '3 weeks'
      },
      {
        role: 'Implementation Team',
        allocation: '60%',
        duration: '2 weeks'
      }
    ],
    risks: [
      {
        risk: 'Resource availability constraints',
        impact: 'medium',
        probability: 'medium',
        mitigation: 'Secure resource commitments early and have backup plans'
      },
      {
        risk: 'Scope creep during implementation',
        impact: 'medium',
        probability: 'high',
        mitigation: 'Clear scope definition and change control process'
      }
    ],
    successCriteria: [
      'All identified gaps addressed',
      'Compliance verification completed',
      'Documentation updated',
      'Staff training completed',
      'Monitoring processes established'
    ]
  };

  // Return appropriate plan based on gap type
  const gapTitle = gapData?.title || '';
  return planTemplates[gapTitle as keyof typeof planTemplates] || defaultPlan;
}
