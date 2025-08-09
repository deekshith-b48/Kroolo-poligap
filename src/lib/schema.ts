/**
 * Database Schema Definitions
 * Based on the recommended data model for POLIGAP
 */

import { ObjectId } from 'mongodb';

// MongoDB Collections Schema Definitions

// Users Collection
export interface User {
  _id: ObjectId;
  orgId: ObjectId;
  email: string;
  displayName: string;
  roles: ('admin' | 'compliance' | 'viewer')[];
  mfaEnabled: boolean;
  createdAt: Date;
  
  // Additional fields for implementation
  firstName?: string;
  lastName?: string;
  password?: string; // hashed
  avatar?: string;
  phone?: string;
  timezone?: string;
  language?: string;
  lastLogin?: Date;
  lastLogout?: Date;
  emailVerification?: {
    verified: boolean;
    token?: string;
    expires?: Date;
    verifiedAt?: Date;
  };
  passwordReset?: {
    token?: string;
    expires?: Date;
    requestedAt?: Date;
  };
  security?: {
    failedLoginAttempts: number;
    lastFailedLogin?: Date;
    lastSuccessfulLogin?: Date;
    passwordChangedAt?: Date;
  };
  settings?: {
    notifications?: {
      email: boolean;
      inApp: boolean;
      slack: boolean;
    };
    theme?: string;
    dateFormat?: string;
    timeFormat?: string;
  };
  status?: 'active' | 'pending_verification' | 'suspended';
  updatedAt?: Date;
}

// Organizations Collection
export interface Organization {
  _id: ObjectId;
  name: string;
  billingPlan: 'free' | 'pro' | 'enterprise';
  settings: {
    domain?: string;
    allowedEmailDomains?: string[];
    autoApproveUsers?: boolean;
    retentionPolicy?: {
      documents: number; // days
      analyses: number; // days
      auditLogs: number; // days
    };
    complianceFrameworks?: string[];
    webhookUrl?: string;
    apiKeyHash?: string;
  };
  createdAt: Date;
  
  // Additional fields for implementation
  slug?: string;
  description?: string;
  logo?: string;
  website?: string;
  industry?: string;
  size?: 'startup' | 'small' | 'medium' | 'large' | 'enterprise';
  subscription?: {
    status: 'active' | 'cancelled' | 'expired' | 'trial';
    plan: string;
    expiresAt?: Date;
    customerId?: string;
    subscriptionId?: string;
  };
  limits?: {
    maxUsers: number;
    maxDocuments: number;
    maxStorageGB: number;
    maxAnalysesPerMonth: number;
  };
  usage?: {
    currentUsers: number;
    currentDocuments: number;
    currentStorageGB: number;
    analysesThisMonth: number;
  };
  status?: 'active' | 'suspended' | 'pending';
  updatedAt?: Date;
}

// Documents Collection
export interface Document {
  _id: ObjectId;
  orgId: ObjectId;
  title: string;
  owner: ObjectId; // userId
  platform: string; // 'manual', 'google-drive', 'sharepoint', etc.
  versions: ObjectId[]; // array of versionIds
  tags: string[];
  createdAt: Date;
  
  // Additional fields for implementation
  description?: string;
  category?: string;
  type?: 'policy' | 'procedure' | 'contract' | 'regulation' | 'standard' | 'other';
  source?: string; // original source/platform
  sourceId?: string; // external platform document ID
  language?: string;
  isActive?: boolean;
  parentDocumentId?: ObjectId; // for document relationships
  collaborators?: ObjectId[]; // userIds with access
  permissions?: {
    public?: boolean;
    orgLevel?: boolean;
    restrictedUsers?: ObjectId[];
  };
  metadata?: {
    author?: string;
    department?: string;
    approvalStatus?: 'draft' | 'review' | 'approved' | 'deprecated';
    approvedBy?: ObjectId;
    approvedAt?: Date;
    nextReviewDate?: Date;
    version?: string;
    externalUrl?: string;
  };
  status?: 'active' | 'archived' | 'deleted';
  updatedAt?: Date;
}

// Document Versions Collection
export interface DocumentVersion {
  _id: ObjectId;
  docId: ObjectId;
  s3Key: string; // path to original file in S3
  textPath: string; // path to extracted text in S3
  normalizedTextSummary: string; // brief summary of normalized text
  createdAt: Date;
  processedAt?: Date;
  
  // Additional fields for implementation
  filename: string;
  contentType: string;
  size: number; // bytes
  hash: string; // file hash for deduplication
  extractedText?: string; // full extracted text (if small enough)
  ocrMetadata?: {
    engine: string; // 'tesseract', 'google-vision', 'aws-textract'
    confidence: number;
    language: string;
    pageCount?: number;
    extractionTime?: number; // milliseconds
  };
  processingStatus: 'uploaded' | 'ocr_in_progress' | 'ocr_completed' | 'parsing_in_progress' | 
                   'parsing_completed' | 'embedding_in_progress' | 'ready' | 'failed';
  processingErrors?: string[];
  uploadedBy: ObjectId;
  isLatest?: boolean;
  updatedAt?: Date;
}

// Document Clauses Collection
export interface DocumentClause {
  _id: ObjectId;
  versionId: ObjectId;
  clauseText: string;
  start: number; // character position start
  end: number; // character position end
  clauseHash: string; // hash for deduplication
  
  // Additional fields for implementation
  clauseNumber?: string; // "1.2.3" or "Section A"
  clauseType?: 'title' | 'paragraph' | 'list_item' | 'table' | 'image_caption' | 'footer' | 'header';
  pageNumber?: number;
  confidence?: number; // parsing confidence
  language?: string;
  parent?: ObjectId; // parent clause for hierarchical structure
  children?: ObjectId[]; // child clauses
  metadata?: {
    fontSize?: number;
    isBold?: boolean;
    isItalic?: boolean;
    indentLevel?: number;
    listType?: 'bullet' | 'numbered' | 'none';
  };
  createdAt?: Date;
}

// Connectors Collection
export interface Connector {
  _id: ObjectId;
  orgId: ObjectId;
  type: 'google-drive' | 'sharepoint' | 'dropbox' | 'slack' | 'teams' | 'jira' | 'confluence' | 'github' | 'other';
  encryptedCredentials: string; // encrypted JSON of platform credentials
  lastSynced?: Date;
  status: 'connected' | 'disconnected' | 'error' | 'syncing';
  
  // Additional fields for implementation
  name: string;
  description?: string;
  connectionId: string; // unique connection identifier
  config: {
    autoSync: boolean;
    syncFrequency: 'manual' | 'hourly' | 'daily' | 'weekly';
    documentTypes: string[]; // file types to sync
    folderFilters: string[]; // specific folders/paths to sync
    excludePatterns: string[]; // patterns to exclude
  };
  sync: {
    status: 'idle' | 'syncing' | 'error' | 'completed';
    lastSync?: Date;
    nextSync?: Date;
    totalDocuments: number;
    newDocuments: number;
    updatedDocuments: number;
    failedDocuments: number;
    errorDetails?: string[];
  };
  webhooks?: {
    enabled: boolean;
    url?: string;
    secret?: string;
    lastReceived?: Date;
  };
  health: 'healthy' | 'warning' | 'error';
  connectedAt: Date;
  connectedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

// Analysis Jobs Collection
export interface AnalysisJob {
  _id: ObjectId;
  orgId: ObjectId;
  createdBy: ObjectId;
  docIds: ObjectId[]; // documents to analyze
  status: 'queued' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  steps: AnalysisStep[];
  resultRef?: string; // reference to analysis results
  
  // Additional fields for implementation
  name?: string;
  description?: string;
  jobType: 'single_document' | 'bulk_analysis' | 'scheduled' | 'webhook_triggered';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  frameworks: string[]; // compliance frameworks to check against
  config: {
    includeGapAnalysis: boolean;
    includeRecommendations: boolean;
    confidenceThreshold: number;
    customRules?: ObjectId[];
  };
  progress: {
    currentStep: number;
    totalSteps: number;
    percentage: number;
    estimatedTimeRemaining?: number; // seconds
  };
  startedAt?: Date;
  completedAt?: Date;
  errorDetails?: string[];
  retryCount?: number;
  maxRetries?: number;
  scheduledFor?: Date; // for scheduled jobs
  triggeredBy?: 'user' | 'webhook' | 'schedule' | 'connector_sync';
  createdAt: Date;
  updatedAt: Date;
}

export interface AnalysisStep {
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  startedAt?: Date;
  completedAt?: Date;
  errorMessage?: string;
  metadata?: any;
}

// Document Analysis Collection
export interface DocumentAnalysis {
  _id: ObjectId;
  docVersionId: ObjectId;
  complianceScore: number; // 0-100
  gaps: ComplianceGap[];
  frameworks: string[]; // frameworks analyzed against
  
  // Additional fields for implementation
  analysisJobId?: ObjectId;
  analysisDate: Date;
  analysisVersion: string; // version of analysis engine
  overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  recommendations: Recommendation[];
  ruleResults: RuleResult[];
  summary: {
    totalRules: number;
    passedRules: number;
    failedRules: number;
    warningRules: number;
    criticalIssues: number;
    confidenceScore: number;
  };
  llmAnalysis?: {
    model: string;
    prompt: string;
    response: string;
    confidence: number;
    processingTime: number;
  };
  createdAt: Date;
  updatedAt?: Date;
}

export interface ComplianceGap {
  id: string;
  issue: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendation: string;
  framework?: string;
  ruleId?: string;
  clauseIds?: ObjectId[]; // related document clauses
  confidence?: number;
  category?: string;
  remediation?: {
    effort: 'low' | 'medium' | 'high';
    timeline: string;
    priority: number;
    assignedTo?: ObjectId;
  };
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  effort: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  timeline: string;
  framework?: string;
  relatedGaps?: string[];
}

export interface RuleResult {
  ruleId: string;
  ruleName: string;
  framework: string;
  status: 'pass' | 'fail' | 'warning' | 'not_applicable';
  confidence: number;
  message: string;
  evidence?: string[];
  clauseIds?: ObjectId[];
}

// Actions Collection (Tasking)
export interface Action {
  _id: ObjectId;
  orgId: ObjectId;
  title: string;
  description: string;
  type: 'compliance_gap' | 'recommendation' | 'review' | 'approval' | 'custom';
  status: 'open' | 'in_progress' | 'completed' | 'cancelled' | 'blocked';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedTo?: ObjectId;
  createdBy: ObjectId;
  dueDate?: Date;
  relatedDocuments?: ObjectId[];
  relatedAnalysis?: ObjectId;
  tags?: string[];
  comments?: ActionComment[];
  attachments?: ActionAttachment[];
  workflow?: {
    currentStep: string;
    steps: WorkflowStep[];
  };
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface ActionComment {
  id: string;
  userId: ObjectId;
  comment: string;
  createdAt: Date;
}

export interface ActionAttachment {
  id: string;
  filename: string;
  s3Key: string;
  contentType: string;
  size: number;
  uploadedBy: ObjectId;
  uploadedAt: Date;
}

export interface WorkflowStep {
  id: string;
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  assignedTo?: ObjectId;
  completedAt?: Date;
  comments?: string;
}

// Audit Collection (Append-only)
export interface AuditLog {
  _id: ObjectId;
  orgId: ObjectId;
  userId?: ObjectId;
  action: string; // 'user.login', 'document.uploaded', 'analysis.completed', etc.
  resourceType: string; // 'user', 'document', 'analysis', 'connector', etc.
  resourceId: string;
  details: any; // flexible object with action-specific details
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  
  // Additional fields for implementation
  sessionId?: string;
  correlationId?: string; // for tracking related actions
  severity: 'info' | 'warning' | 'error' | 'critical';
  source: 'api' | 'web' | 'worker' | 'webhook' | 'schedule';
  metadata?: {
    version?: string;
    environment?: string;
    feature?: string;
  };
}

// Reports Collection
export interface Report {
  _id: ObjectId;
  orgId: ObjectId;
  title: string;
  description?: string;
  templateId?: ObjectId;
  createdBy: ObjectId;
  status: 'generating' | 'completed' | 'failed' | 'cancelled';
  format: 'pdf' | 'excel' | 'csv' | 'html';
  filters: any; // report-specific filters
  s3Key?: string; // generated report file location
  
  // Additional fields for implementation
  reportType: 'compliance_summary' | 'gap_analysis' | 'document_inventory' | 'audit_trail' | 'custom';
  config: {
    dateRange?: {
      start: Date;
      end: Date;
    };
    includeDocuments?: ObjectId[];
    includeFrameworks?: string[];
    groupBy?: string[];
    sortBy?: string;
    filters?: any;
  };
  generation: {
    startedAt?: Date;
    completedAt?: Date;
    processingTime?: number; // milliseconds
    errorDetails?: string[];
    retryCount?: number;
  };
  sharing: {
    isPublic?: boolean;
    sharedWith?: ObjectId[]; // userIds
    expiresAt?: Date;
    downloadCount?: number;
  };
  size?: number; // file size in bytes
  createdAt: Date;
  updatedAt: Date;
}

// Events Collection (Activity Feed)
export interface Event {
  _id: ObjectId;
  orgId: ObjectId;
  userId?: ObjectId;
  type: string; // 'document.uploaded', 'analysis.completed', 'user.invited', etc.
  title: string;
  description: string;
  entityType: string; // 'document', 'analysis', 'user', 'connector', etc.
  entityId: ObjectId;
  timestamp: Date;
  
  // Additional fields for implementation
  severity: 'info' | 'success' | 'warning' | 'error';
  category: 'document' | 'analysis' | 'user' | 'connector' | 'system' | 'security';
  metadata?: {
    changes?: any; // what changed
    previousValues?: any;
    newValues?: any;
    source?: string;
  };
  isRead?: boolean;
  readBy?: ObjectId[]; // users who have read this event
  isSystem?: boolean; // system-generated vs user-generated
  visibility: 'public' | 'org' | 'private'; // who can see this event
  relatedEvents?: ObjectId[]; // related events for grouping
}

// AstraDB Schema Definitions

// Embeddings Table
export interface Embedding {
  orgId: string; // partition key
  docId: string; // clustering key
  versionId: string;
  chunkId: string;
  embedding: number[]; // vector type
  textSnippet: string;
  metadata: {
    clauseId?: string;
    offset: number;
    language: string;
    chunkSize: number;
    model: string; // embedding model used
    confidence?: number;
  };
  createdAt: Date;
}

// Usage Patterns for AstraDB:
// 1. Find top-k vectors for a query (semantic search / RAG)
// 2. Bulk delete embeddings when doc version removed  
// 3. High throughput reads for RAG

export interface VectorSearchQuery {
  vector: number[];
  limit: number;
  orgId: string;
  filter?: {
    docIds?: string[];
    dateRange?: {
      start: Date;
      end: Date;
    };
    language?: string;
    minConfidence?: number;
  };
}

export interface VectorSearchResult {
  docId: string;
  versionId: string;
  chunkId: string;
  textSnippet: string;
  score: number; // similarity score
  metadata: any;
}

// Composite Types and Interfaces

export interface DatabaseCollections {
  users: User[];
  orgs: Organization[];
  documents: Document[];
  document_versions: DocumentVersion[];
  document_clauses: DocumentClause[];
  connectors: Connector[];
  analysis_jobs: AnalysisJob[];
  document_analysis: DocumentAnalysis[];
  actions: Action[];
  audit: AuditLog[];
  reports: Report[];
  events: Event[];
}

export interface AstraDBTables {
  embeddings: Embedding[];
}
