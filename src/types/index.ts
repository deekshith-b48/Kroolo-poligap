// Base Types
export interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
  role: UserRole;
  orgId: string;
  oauthProvider: 'google' | 'github' | 'microsoft';
  createdAt: Date;
  updatedAt: Date;
}

export interface Organization {
  id: string;
  name: string;
  ownerId: string;
  subscriptionTier: 'free' | 'pro' | 'enterprise';
  createdAt: Date;
  updatedAt: Date;
  settings?: OrgSettings;
}

export interface OrgSettings {
  allowedDomains?: string[];
  defaultComplianceFrameworks?: ComplianceFramework[];
  notificationSettings?: NotificationSettings;
}

export interface NotificationSettings {
  emailNotifications: boolean;
  taskReminders: boolean;
  gapAlerts: boolean;
  weeklyReports: boolean;
}

export type UserRole = 'owner' | 'admin' | 'user';

// Document Types
export interface Document {
  id: string;
  orgId: string;
  name: string;
  originalName: string;
  fileType: 'pdf' | 'docx' | 'doc';
  size: number;
  content: string;
  metadata: DocumentMetadata;
  uploadedBy: string;
  uploadDate: Date;
  status: 'processing' | 'ready' | 'error';
  processingError?: string;
}

export interface DocumentMetadata {
  wordCount: number;
  pageCount?: number;
  language?: string;
  lastModified?: Date;
  extractedImages?: number;
  documentStructure?: DocumentSection[];
}

export interface DocumentSection {
  title: string;
  content: string;
  pageNumber?: number;
  level: number; // heading level
}

// Compliance Types
export type ComplianceFramework = 
  | 'GDPR' 
  | 'HIPAA' 
  | 'ISO27001' 
  | 'SOC2' 
  | 'PCI-DSS' 
  | 'CCPA' 
  | 'NIST'
  | 'Custom';

export type ComplianceStatus = 'compliant' | 'partial' | 'missing';
export type GapSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface ComplianceGap {
  id: string;
  docId: string;
  orgId: string;
  framework: ComplianceFramework;
  section: string;
  requirement: string;
  status: ComplianceStatus;
  severity: GapSeverity;
  description: string;
  recommendation: string;
  estimatedEffort?: string;
  dueDate?: Date;
  assignedTo?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplianceAnalysis {
  id: string;
  docId: string;
  framework: ComplianceFramework;
  overallScore: number; // 0-100
  gaps: ComplianceGap[];
  compliantSections: string[];
  analysisDate: Date;
  aiConfidence: number; // 0-1
}

// Remediation Types
export interface RemediationPlan {
  id: string;
  docId: string;
  orgId: string;
  gaps: string[]; // gap IDs
  title: string;
  description: string;
  steps: RemediationStep[];
  priority: 'low' | 'medium' | 'high';
  estimatedCompletion: Date;
  status: 'draft' | 'approved' | 'in-progress' | 'completed';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RemediationStep {
  id: string;
  title: string;
  description: string;
  assignedTo?: string;
  dueDate?: Date;
  status: 'pending' | 'in-progress' | 'completed';
  dependencies?: string[]; // other step IDs
  resources?: RemediationResource[];
}

export interface RemediationResource {
  type: 'document' | 'link' | 'template';
  title: string;
  url?: string;
  description?: string;
}

// Policy Types
export interface GeneratedPolicy {
  id: string;
  orgId: string;
  title: string;
  framework: ComplianceFramework;
  content: string;
  sections: PolicySection[];
  version: string;
  status: 'draft' | 'review' | 'approved' | 'active';
  createdBy: string;
  reviewedBy?: string;
  approvedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  expiryDate?: Date;
}

export interface PolicySection {
  id: string;
  title: string;
  content: string;
  order: number;
  required: boolean;
  customizable: boolean;
}

export interface PolicyTemplate {
  id: string;
  name: string;
  framework: ComplianceFramework;
  description: string;
  sections: PolicySection[];
  variables: PolicyVariable[];
}

export interface PolicyVariable {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'email' | 'url';
  required: boolean;
  defaultValue?: string;
  placeholder?: string;
}

// Task Types
export interface Task {
  id: string;
  orgId: string;
  title: string;
  description?: string;
  type: 'gap-remediation' | 'policy-review' | 'document-upload' | 'compliance-check' | 'other';
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in-progress' | 'review' | 'done';
  assignedTo: string;
  createdBy: string;
  relatedDocId?: string;
  relatedGapId?: string;
  dueDate?: Date;
  tags?: string[];
  attachments?: TaskAttachment[];
  comments?: TaskComment[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskAttachment {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
}

export interface TaskComment {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

// Notification Types
export interface Notification {
  id: string;
  userId: string;
  orgId: string;
  type: 'gap-detected' | 'task-assigned' | 'deadline-approaching' | 'policy-approved' | 'document-processed';
  title: string;
  message: string;
  data?: Record<string, any>;
  read: boolean;
  actionUrl?: string;
  createdAt: Date;
}

export interface ClientNotification {
  id: string;
  orgId: string;
  clientEmails: string[];
  subject: string;
  message: string;
  policyId?: string;
  documentId?: string;
  status: 'draft' | 'sent' | 'delivered' | 'opened';
  sentAt?: Date;
  deliveredAt?: Date;
  openedAt?: Date;
  createdBy: string;
  createdAt: Date;
}

// Dashboard Types
export interface DashboardStats {
  totalDocuments: number;
  totalGaps: number;
  openGaps: number;
  fixedGaps: number;
  clientsNotified: number;
  activeTasks: number;
  overdueTasks: number;
  complianceScore: number; // 0-100
  gapsByFramework: Record<ComplianceFramework, number>;
  gapsBySeverity: Record<GapSeverity, number>;
  recentActivity: ActivityLog[];
}

export interface ActivityLog {
  id: string;
  orgId: string;
  userId: string;
  userName: string;
  action: string;
  resourceType: 'document' | 'gap' | 'task' | 'policy' | 'user';
  resourceId: string;
  resourceName: string;
  details?: Record<string, any>;
  timestamp: Date;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T = any> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

// Form Types
export interface DocumentUploadForm {
  files: FileList;
  framework?: ComplianceFramework;
  description?: string;
}

export interface GapAnalysisForm {
  documentId: string;
  framework: ComplianceFramework;
  priority?: 'low' | 'medium' | 'high';
}

export interface PolicyGenerationForm {
  orgName: string;
  framework: ComplianceFramework;
  industry?: string;
  tone: 'formal' | 'professional' | 'friendly';
  includeDataProcessing: boolean;
  includeUserRights: boolean;
  includeDataRetention: boolean;
  customSections?: string[];
}

export interface TaskCreateForm {
  title: string;
  description?: string;
  type: Task['type'];
  priority: Task['priority'];
  assignedTo: string;
  dueDate?: Date;
  relatedDocId?: string;
  relatedGapId?: string;
  tags?: string[];
}

// WebSocket Types
export interface WebSocketMessage {
  type: 'task-update' | 'gap-detected' | 'document-processed' | 'notification';
  data: any;
  userId?: string;
  orgId: string;
  timestamp: Date;
}

// AI Service Types
export interface AIAnalysisRequest {
  documentContent: string;
  framework: ComplianceFramework;
  documentMetadata?: DocumentMetadata;
}

export interface AIAnalysisResponse {
  gaps: ComplianceGap[];
  overallScore: number;
  confidence: number;
  processingTime: number;
  modelVersion: string;
}

export interface AIPolicyRequest {
  orgName: string;
  framework: ComplianceFramework;
  industry?: string;
  tone: 'formal' | 'professional' | 'friendly';
  requirements: string[];
}

export interface AIPolicyResponse {
  title: string;
  content: string;
  sections: PolicySection[];
  suggestedReviewDate: Date;
}

// Error Types
export interface AppError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: Date;
}

// Filter and Search Types
export interface DocumentFilter {
  framework?: ComplianceFramework;
  status?: Document['status'];
  uploadedBy?: string;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
}

export interface GapFilter {
  framework?: ComplianceFramework;
  severity?: GapSeverity;
  status?: ComplianceStatus;
  assignedTo?: string;
  dueDate?: Date;
  search?: string;
}

export interface TaskFilter {
  type?: Task['type'];
  status?: Task['status'];
  priority?: Task['priority'];
  assignedTo?: string;
  dueDate?: Date;
  search?: string;
}
