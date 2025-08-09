'use client';

import React from 'react';
import { WorkflowStep, Workflow } from './workflow-engine';
import { 
  FileText, 
  Shield, 
  AlertTriangle, 
  CheckCircle2, 
  Users, 
  Clock,
  Search,
  Upload,
  Eye,
  Send,
  Settings,
  Target,
  Award
} from 'lucide-react';

// GDPR Assessment Workflow Template
export const gdprAssessmentWorkflow: Workflow = {
  id: 'gdpr-assessment',
  name: 'GDPR Compliance Assessment',
  description: 'Comprehensive GDPR compliance evaluation and gap analysis',
  category: 'Assessment',
  estimatedDuration: '2-3 hours',
  status: 'draft',
  steps: [
    {
      id: 'data-mapping',
      title: 'Data Mapping & Inventory',
      description: 'Identify and catalog all personal data processing activities',
      type: 'task',
      status: 'pending',
      icon: 'Search',
      estimatedTime: '45 minutes',
      instructions: [
        'Review all systems that process personal data',
        'Document data sources and destinations',
        'Identify legal basis for processing',
        'Map data flows between systems'
      ],
      requirements: [
        'Access to system documentation',
        'Database schema information',
        'Third-party integrations list'
      ]
    },
    {
      id: 'privacy-policy-review',
      title: 'Privacy Policy Review',
      description: 'Evaluate current privacy policy against GDPR requirements',
      type: 'review',
      status: 'pending',
      icon: 'FileText',
      estimatedTime: '30 minutes',
      instructions: [
        'Check for required GDPR disclosures',
        'Verify contact information accuracy',
        'Review data retention policies',
        'Assess data subject rights coverage'
      ],
      requirements: [
        'Current privacy policy document',
        'GDPR compliance checklist',
        'Legal team consultation'
      ]
    },
    {
      id: 'consent-mechanisms',
      title: 'Consent Mechanisms Audit',
      description: 'Review consent collection and management processes',
      type: 'audit',
      status: 'pending',
      icon: 'Shield',
      estimatedTime: '40 minutes',
      instructions: [
        'Audit consent collection forms',
        'Review consent withdrawal mechanisms',
        'Check consent record keeping',
        'Verify granular consent options'
      ],
      requirements: [
        'Consent forms and UX flows',
        'Consent management system access',
        'User interface screenshots'
      ]
    },
    {
      id: 'data-subject-rights',
      title: 'Data Subject Rights Implementation',
      description: 'Verify implementation of data subject access rights',
      type: 'verification',
      status: 'pending',
      icon: 'Users',
      estimatedTime: '35 minutes',
      instructions: [
        'Test data access request process',
        'Verify data portability features',
        'Check deletion/erasure capabilities',
        'Review rectification procedures'
      ],
      requirements: [
        'Data subject request forms',
        'Automated data export tools',
        'Data deletion procedures'
      ]
    },
    {
      id: 'gap-analysis',
      title: 'Gap Analysis & Risk Assessment',
      description: 'Identify compliance gaps and assess associated risks',
      type: 'analysis',
      status: 'pending',
      icon: 'AlertTriangle',
      estimatedTime: '30 minutes',
      instructions: [
        'Compile identified compliance gaps',
        'Assess risk level for each gap',
        'Prioritize remediation efforts',
        'Estimate remediation costs'
      ],
      requirements: [
        'Assessment findings',
        'Risk assessment framework',
        'Budget planning tools'
      ]
    },
    {
      id: 'remediation-plan',
      title: 'Remediation Plan Creation',
      description: 'Develop action plan to address identified gaps',
      type: 'planning',
      status: 'pending',
      icon: 'Target',
      estimatedTime: '20 minutes',
      instructions: [
        'Create detailed action items',
        'Assign responsibilities',
        'Set realistic timelines',
        'Define success metrics'
      ],
      requirements: [
        'Gap analysis results',
        'Team availability calendar',
        'Resource allocation plan'
      ]
    }
  ]
};

// Document Review Workflow Template
export const documentReviewWorkflow: Workflow = {
  id: 'document-review',
  name: 'Compliance Document Review',
  description: 'Systematic review of compliance-related documents',
  category: 'Review',
  estimatedDuration: '1-2 hours',
  status: 'draft',
  steps: [
    {
      id: 'document-upload',
      title: 'Document Upload & Categorization',
      description: 'Upload documents and categorize by compliance framework',
      type: 'upload',
      status: 'pending',
      icon: 'Upload',
      estimatedTime: '15 minutes',
      instructions: [
        'Upload all relevant documents',
        'Categorize by compliance framework',
        'Tag with document type',
        'Set review priority levels'
      ],
      requirements: [
        'Document files',
        'Classification schema',
        'Metadata requirements'
      ]
    },
    {
      id: 'initial-scan',
      title: 'Automated Initial Scan',
      description: 'AI-powered initial document analysis for compliance issues',
      type: 'automated',
      status: 'pending',
      icon: 'Search',
      estimatedTime: '10 minutes',
      instructions: [
        'Run automated compliance scan',
        'Generate initial findings report',
        'Flag potential issues',
        'Create review checklist'
      ],
      requirements: [
        'AI analysis tools',
        'Compliance rule engines',
        'Document processing pipeline'
      ]
    },
    {
      id: 'manual-review',
      title: 'Expert Manual Review',
      description: 'Detailed manual review by compliance experts',
      type: 'review',
      status: 'pending',
      icon: 'Eye',
      estimatedTime: '45 minutes',
      instructions: [
        'Review AI-flagged sections',
        'Perform comprehensive analysis',
        'Document specific findings',
        'Rate severity of issues'
      ],
      requirements: [
        'Compliance expertise',
        'Review guidelines',
        'Issue tracking system'
      ]
    },
    {
      id: 'stakeholder-consultation',
      title: 'Stakeholder Consultation',
      description: 'Consult with relevant stakeholders on findings',
      type: 'consultation',
      status: 'pending',
      icon: 'Users',
      estimatedTime: '30 minutes',
      instructions: [
        'Present findings to stakeholders',
        'Gather additional context',
        'Validate recommendations',
        'Obtain approval for changes'
      ],
      requirements: [
        'Stakeholder availability',
        'Findings presentation',
        'Approval workflow'
      ]
    },
    {
      id: 'report-generation',
      title: 'Compliance Report Generation',
      description: 'Generate comprehensive compliance review report',
      type: 'reporting',
      status: 'pending',
      icon: 'FileText',
      estimatedTime: '20 minutes',
      instructions: [
        'Compile all findings',
        'Generate executive summary',
        'Include recommendations',
        'Format for distribution'
      ],
      requirements: [
        'Report templates',
        'Executive summary format',
        'Distribution list'
      ]
    }
  ]
};

// Remediation Planning Workflow Template
export const remediationPlanningWorkflow: Workflow = {
  id: 'remediation-planning',
  name: 'Compliance Remediation Planning',
  description: 'Plan and execute compliance gap remediation activities',
  category: 'Remediation',
  estimatedDuration: '2-4 hours',
  status: 'draft',
  steps: [
    {
      id: 'gap-prioritization',
      title: 'Gap Prioritization & Risk Assessment',
      description: 'Prioritize compliance gaps based on risk and impact',
      type: 'analysis',
      status: 'pending',
      icon: 'AlertTriangle',
      estimatedTime: '30 minutes',
      instructions: [
        'Assess risk level of each gap',
        'Evaluate business impact',
        'Consider regulatory requirements',
        'Prioritize remediation order'
      ],
      requirements: [
        'Gap analysis results',
        'Risk assessment framework',
        'Business impact analysis'
      ]
    },
    {
      id: 'resource-allocation',
      title: 'Resource Allocation Planning',
      description: 'Determine resources needed for remediation activities',
      type: 'planning',
      status: 'pending',
      icon: 'Users',
      estimatedTime: '45 minutes',
      instructions: [
        'Estimate effort for each remediation',
        'Identify required skill sets',
        'Allocate team members',
        'Plan external resource needs'
      ],
      requirements: [
        'Team availability matrix',
        'Skill assessment database',
        'Budget allocation limits'
      ]
    },
    {
      id: 'timeline-development',
      title: 'Timeline & Milestone Development',
      description: 'Create detailed project timeline with key milestones',
      type: 'planning',
      status: 'pending',
      icon: 'Clock',
      estimatedTime: '40 minutes',
      instructions: [
        'Create detailed project schedule',
        'Define key milestones',
        'Set realistic deadlines',
        'Build in buffer time'
      ],
      requirements: [
        'Project management tools',
        'Dependency mapping',
        'Resource calendars'
      ]
    },
    {
      id: 'implementation-strategy',
      title: 'Implementation Strategy Design',
      description: 'Design comprehensive implementation approach',
      type: 'strategy',
      status: 'pending',
      icon: 'Settings',
      estimatedTime: '50 minutes',
      instructions: [
        'Define implementation phases',
        'Plan testing strategies',
        'Design rollback procedures',
        'Create communication plan'
      ],
      requirements: [
        'Implementation frameworks',
        'Testing environments',
        'Communication templates'
      ]
    },
    {
      id: 'monitoring-setup',
      title: 'Monitoring & Tracking Setup',
      description: 'Establish monitoring and progress tracking mechanisms',
      type: 'setup',
      status: 'pending',
      icon: 'Target',
      estimatedTime: '25 minutes',
      instructions: [
        'Define success metrics',
        'Set up progress tracking',
        'Create dashboard views',
        'Schedule review meetings'
      ],
      requirements: [
        'Monitoring tools',
        'KPI definitions',
        'Dashboard templates'
      ]
    },
    {
      id: 'stakeholder-approval',
      title: 'Stakeholder Review & Approval',
      description: 'Present plan to stakeholders for review and approval',
      type: 'approval',
      status: 'pending',
      icon: 'Award',
      estimatedTime: '30 minutes',
      instructions: [
        'Present comprehensive plan',
        'Address stakeholder questions',
        'Incorporate feedback',
        'Obtain formal approval'
      ],
      requirements: [
        'Presentation materials',
        'Stakeholder calendar',
        'Approval workflow'
      ]
    }
  ]
};

// Risk Assessment Workflow Template
export const riskAssessmentWorkflow: Workflow = {
  id: 'risk-assessment',
  name: 'Compliance Risk Assessment',
  description: 'Comprehensive assessment of compliance-related risks',
  category: 'Assessment',
  estimatedDuration: '3-4 hours',
  status: 'draft',
  steps: [
    {
      id: 'risk-identification',
      title: 'Risk Identification & Cataloging',
      description: 'Identify and catalog all potential compliance risks',
      type: 'identification',
      status: 'pending',
      icon: 'Search',
      estimatedTime: '60 minutes',
      instructions: [
        'Review regulatory requirements',
        'Analyze business processes',
        'Identify potential risk sources',
        'Catalog all identified risks'
      ],
      requirements: [
        'Regulatory frameworks',
        'Process documentation',
        'Risk taxonomy'
      ]
    },
    {
      id: 'impact-analysis',
      title: 'Impact Analysis & Quantification',
      description: 'Analyze and quantify potential impact of identified risks',
      type: 'analysis',
      status: 'pending',
      icon: 'AlertTriangle',
      estimatedTime: '50 minutes',
      instructions: [
        'Assess financial impact',
        'Evaluate operational disruption',
        'Consider reputational damage',
        'Quantify regulatory penalties'
      ],
      requirements: [
        'Financial models',
        'Historical incident data',
        'Penalty schedules'
      ]
    },
    {
      id: 'probability-assessment',
      title: 'Probability Assessment',
      description: 'Assess likelihood of risk occurrence',
      type: 'assessment',
      status: 'pending',
      icon: 'Target',
      estimatedTime: '40 minutes',
      instructions: [
        'Analyze historical patterns',
        'Consider current controls',
        'Evaluate external factors',
        'Assign probability ratings'
      ],
      requirements: [
        'Historical data',
        'Control effectiveness metrics',
        'Industry benchmarks'
      ]
    },
    {
      id: 'risk-rating',
      title: 'Risk Rating & Prioritization',
      description: 'Calculate risk scores and prioritize risks',
      type: 'calculation',
      status: 'pending',
      icon: 'BarChart3',
      estimatedTime: '30 minutes',
      instructions: [
        'Calculate risk scores',
        'Apply risk matrix',
        'Prioritize by criticality',
        'Validate with stakeholders'
      ],
      requirements: [
        'Risk calculation framework',
        'Risk matrix templates',
        'Stakeholder input'
      ]
    },
    {
      id: 'mitigation-planning',
      title: 'Mitigation Strategy Planning',
      description: 'Develop strategies to mitigate identified risks',
      type: 'planning',
      status: 'pending',
      icon: 'Shield',
      estimatedTime: '45 minutes',
      instructions: [
        'Identify mitigation options',
        'Evaluate cost-benefit',
        'Design control measures',
        'Plan implementation approach'
      ],
      requirements: [
        'Mitigation frameworks',
        'Cost-benefit models',
        'Control catalogs'
      ]
    },
    {
      id: 'monitoring-plan',
      title: 'Risk Monitoring Plan',
      description: 'Establish ongoing risk monitoring and review processes',
      type: 'monitoring',
      status: 'pending',
      icon: 'Eye',
      estimatedTime: '25 minutes',
      instructions: [
        'Define monitoring indicators',
        'Set review frequencies',
        'Create escalation procedures',
        'Establish reporting requirements'
      ],
      requirements: [
        'Monitoring tools',
        'KRI definitions',
        'Escalation procedures'
      ]
    }
  ]
};

// Workflow Template Registry
export const workflowTemplates = {
  'gdpr-assessment': gdprAssessmentWorkflow,
  'document-review': documentReviewWorkflow,
  'remediation-planning': remediationPlanningWorkflow,
  'risk-assessment': riskAssessmentWorkflow
};

// Template Categories
export const workflowCategories = [
  'Assessment',
  'Review',
  'Remediation',
  'Monitoring',
  'Training',
  'Reporting'
];

// Helper function to get templates by category
export function getTemplatesByCategory(category: string): Workflow[] {
  return Object.values(workflowTemplates).filter(
    template => template.category === category
  );
}

// Helper function to get all template summaries
export function getTemplateSummaries() {
  return Object.values(workflowTemplates).map(template => ({
    id: template.id,
    name: template.name,
    description: template.description,
    category: template.category,
    estimatedDuration: template.estimatedDuration,
    stepCount: template.steps.length
  }));
}
