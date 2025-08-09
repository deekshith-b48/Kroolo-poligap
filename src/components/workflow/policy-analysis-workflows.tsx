'use client';

import React from 'react';
import { WorkflowStep, Workflow } from './workflow-engine';

// Policy Platform Analysis Workflow Template
export const policyPlatformAnalysisWorkflow: Workflow = {
  id: 'policy-platform-analysis',
  name: 'AI-Powered Policy Analysis',
  description: 'Comprehensive AI analysis of policies across multiple platforms',
  category: 'Analysis',
  estimatedDuration: '30-45 minutes',
  status: 'draft',
  steps: [
    {
      id: 'platform-selection',
      title: 'Platform Selection',
      description: 'Select platforms to analyze for policy compliance',
      type: 'form',
      status: 'pending',
      icon: 'Settings',
      estimatedTime: '5 minutes',
      instructions: [
        'Choose platforms to scan for policy documents',
        'Configure access credentials for each platform',
        'Set scanning depth and document types',
        'Review platform-specific compliance requirements'
      ],
      requirements: [
        'Platform access credentials',
        'Administrative permissions',
        'API access tokens where applicable'
      ]
    },
    {
      id: 'document-ingestion',
      title: 'Document Ingestion & Scanning',
      description: 'AI-powered scanning and ingestion of policy documents',
      type: 'automated',
      status: 'pending',
      icon: 'Search',
      estimatedTime: '10 minutes',
      instructions: [
        'Connect to selected platforms via APIs',
        'Scan and identify policy-related documents',
        'Extract text content from various formats',
        'Store documents in vector database for analysis'
      ],
      requirements: [
        'Platform API connections',
        'Document processing pipeline',
        'Vector database storage'
      ]
    },
    {
      id: 'ai-compliance-analysis',
      title: 'AI Compliance Analysis',
      description: 'Advanced AI analysis for compliance gaps and risks',
      type: 'automated',
      status: 'pending',
      icon: 'Target',
      estimatedTime: '15 minutes',
      instructions: [
        'Run NLP models on extracted documents',
        'Identify compliance frameworks (GDPR, HIPAA, etc.)',
        'Detect policy gaps and violations',
        'Generate risk scores and priority ratings'
      ],
      requirements: [
        'AI/ML processing models',
        'Compliance framework databases',
        'Risk assessment algorithms'
      ]
    },
    {
      id: 'results-generation',
      title: 'Results & Recommendations',
      description: 'Generate actionable insights and recommendations',
      type: 'reporting',
      status: 'pending',
      icon: 'FileText',
      estimatedTime: '10 minutes',
      instructions: [
        'Compile analysis results into actionable items',
        'Prioritize findings by risk level',
        'Generate fix recommendations',
        'Create compliance improvement roadmap'
      ],
      requirements: [
        'Results aggregation system',
        'Recommendation engine',
        'Reporting templates'
      ]
    }
  ]
};

// Policy Update Notification Workflow
export const policyNotificationWorkflow: Workflow = {
  id: 'policy-notification',
  name: 'Policy Update Notification',
  description: 'Automated notification system for policy changes',
  category: 'Communication',
  estimatedDuration: '15-20 minutes',
  status: 'draft',
  steps: [
    {
      id: 'stakeholder-identification',
      title: 'Stakeholder Identification',
      description: 'Identify and categorize stakeholders for notification',
      type: 'analysis',
      status: 'pending',
      icon: 'Users',
      estimatedTime: '5 minutes',
      instructions: [
        'Analyze affected policy areas',
        'Identify relevant team members and departments',
        'Categorize stakeholders by impact level',
        'Determine notification priorities'
      ],
      requirements: [
        'Organizational structure data',
        'Role-based access mappings',
        'Impact assessment criteria'
      ]
    },
    {
      id: 'message-customization',
      title: 'Message Customization',
      description: 'Create personalized notification messages',
      type: 'form',
      status: 'pending',
      icon: 'FileText',
      estimatedTime: '8 minutes',
      instructions: [
        'Customize email subject and content',
        'Add policy change summaries',
        'Include action items for each stakeholder',
        'Preview messages before sending'
      ],
      requirements: [
        'Email templates',
        'Personalization engine',
        'Content management system'
      ]
    },
    {
      id: 'notification-delivery',
      title: 'Notification Delivery',
      description: 'Send notifications and track delivery status',
      type: 'automated',
      status: 'pending',
      icon: 'Send',
      estimatedTime: '7 minutes',
      instructions: [
        'Send notifications via email and internal channels',
        'Track delivery and open rates',
        'Monitor acknowledgment responses',
        'Generate delivery reports'
      ],
      requirements: [
        'Email delivery service',
        'Analytics tracking',
        'Acknowledgment system'
      ]
    }
  ]
};

// Compliance Monitoring Workflow
export const complianceMonitoringWorkflow: Workflow = {
  id: 'compliance-monitoring',
  name: 'Continuous Compliance Monitoring',
  description: 'Real-time monitoring of compliance status across platforms',
  category: 'Monitoring',
  estimatedDuration: 'Ongoing',
  status: 'draft',
  steps: [
    {
      id: 'monitoring-setup',
      title: 'Monitoring Configuration',
      description: 'Configure real-time compliance monitoring',
      type: 'setup',
      status: 'pending',
      icon: 'Settings',
      estimatedTime: '20 minutes',
      instructions: [
        'Set up automated scanning schedules',
        'Configure alert thresholds and triggers',
        'Define monitoring metrics and KPIs',
        'Establish escalation procedures'
      ],
      requirements: [
        'Monitoring infrastructure',
        'Alert management system',
        'Metrics dashboard'
      ]
    },
    {
      id: 'real-time-scanning',
      title: 'Real-time Document Scanning',
      description: 'Continuous scanning for policy changes',
      type: 'monitoring',
      status: 'pending',
      icon: 'Eye',
      estimatedTime: 'Continuous',
      instructions: [
        'Monitor connected platforms for document changes',
        'Detect new policy uploads or modifications',
        'Trigger analysis for changed documents',
        'Update compliance scores in real-time'
      ],
      requirements: [
        'Platform webhooks and APIs',
        'Change detection algorithms',
        'Real-time processing pipeline'
      ]
    },
    {
      id: 'alert-management',
      title: 'Alert & Escalation Management',
      description: 'Manage compliance alerts and escalations',
      type: 'monitoring',
      status: 'pending',
      icon: 'AlertTriangle',
      estimatedTime: 'As needed',
      instructions: [
        'Process incoming compliance alerts',
        'Route alerts to appropriate teams',
        'Track resolution progress',
        'Escalate critical issues automatically'
      ],
      requirements: [
        'Alert routing system',
        'Team notification preferences',
        'Escalation matrix'
      ]
    }
  ]
};

// Export the new workflow templates
export const policyAnalysisWorkflows = {
  'policy-platform-analysis': policyPlatformAnalysisWorkflow,
  'policy-notification': policyNotificationWorkflow,
  'compliance-monitoring': complianceMonitoringWorkflow
};

// Enhanced workflow categories
export const enhancedWorkflowCategories = [
  'Assessment',
  'Review', 
  'Remediation',
  'Analysis',
  'Communication',
  'Monitoring',
  'Training',
  'Reporting'
];

// Updated workflow templates registry
export const allWorkflowTemplates = {
  ...policyAnalysisWorkflows,
  // Import existing templates
  'gdpr-assessment': {
    id: 'gdpr-assessment',
    name: 'GDPR Compliance Assessment',
    description: 'Comprehensive GDPR compliance evaluation',
    category: 'Assessment',
    estimatedDuration: '2-3 hours',
    status: 'draft' as const,
    steps: []
  },
  'document-review': {
    id: 'document-review', 
    name: 'Document Review',
    description: 'Systematic document compliance review',
    category: 'Review',
    estimatedDuration: '1-2 hours',
    status: 'draft' as const,
    steps: []
  }
};

// Helper functions for new policy analysis features
export function getPolicyAnalysisTemplates() {
  return Object.values(policyAnalysisWorkflows).map(template => ({
    id: template.id,
    name: template.name,
    description: template.description,
    category: template.category,
    estimatedDuration: template.estimatedDuration,
    stepCount: template.steps.length,
    isAIPowered: true
  }));
}

export function getTemplatesByComplexity(complexity: 'simple' | 'advanced' | 'ai-powered') {
  const templates = Object.values(allWorkflowTemplates);
  
  switch (complexity) {
    case 'simple':
      return templates.filter(t => t.estimatedDuration?.includes('minutes') || t.steps.length <= 3);
    case 'advanced':
      return templates.filter(t => t.estimatedDuration?.includes('hours') && t.steps.length > 3);
    case 'ai-powered':
      return Object.values(policyAnalysisWorkflows);
    default:
      return templates;
  }
}
