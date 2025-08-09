# Database Schema

## Overview

POLIGAP uses a hybrid database architecture combining MongoDB for operational data and AstraDB for vector embeddings and high-performance semantic search. This design optimizes for both transactional integrity and AI-powered document analysis capabilities.

## MongoDB Collections

### Core Collections (Recommended Data Model)

#### 1. `users`
User account information with role-based access control.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  email: "user@company.com",
  displayName: "John Smith",
  roles: ["admin", "compliance", "viewer"],
  mfaEnabled: true,
  createdAt: ISODate,
  
  // Additional fields
  firstName: "John",
  lastName: "Smith", 
  password: "hashed_password",
  avatar: "s3://avatars/user123.jpg",
  phone: "+1234567890",
  timezone: "America/New_York",
  language: "en",
  lastLogin: ISODate,
  emailVerification: {
    verified: true,
    verifiedAt: ISODate
  },
  security: {
    failedLoginAttempts: 0,
    lastSuccessfulLogin: ISODate,
    passwordChangedAt: ISODate
  },
  settings: {
    notifications: {
      email: true,
      inApp: true,
      slack: false
    },
    theme: "light",
    dateFormat: "MM/DD/YYYY",
    timeFormat: "12h"
  },
  status: "active"
}
```

#### 2. `orgs`
Organization settings and billing information.

```javascript
{
  _id: ObjectId,
  name: "Acme Corporation",
  billingPlan: "enterprise",
  settings: {
    domain: "acme.com",
    allowedEmailDomains: ["acme.com", "acme.org"],
    autoApproveUsers: false,
    retentionPolicy: {
      documents: 2555, // days
      analyses: 365,
      auditLogs: 1095
    },
    complianceFrameworks: ["SOX", "GDPR", "HIPAA"],
    webhookUrl: "https://api.acme.com/poligap-webhook",
    apiKeyHash: "hashed_api_key"
  },
  createdAt: ISODate,
  
  // Additional fields
  slug: "acme-corp",
  description: "Global technology company",
  industry: "Technology",
  size: "large",
  subscription: {
    status: "active",
    plan: "enterprise",
    expiresAt: ISODate,
    customerId: "cust_xyz123"
  },
  limits: {
    maxUsers: 500,
    maxDocuments: 100000,
    maxStorageGB: 1000,
    maxAnalysesPerMonth: 10000
  },
  usage: {
    currentUsers: 45,
    currentDocuments: 1250,
    currentStorageGB: 125.5,
    analysesThisMonth: 342
  }
}
```

#### 3. `documents`
Document metadata and version tracking.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  title: "Employee Privacy Policy",
  owner: ObjectId, // userId
  platform: "google-drive",
  versions: [ObjectId, ObjectId], // versionIds
  tags: ["privacy", "hr", "policy"],
  createdAt: ISODate,
  
  // Additional fields
  description: "Company privacy policy for employee data",
  category: "policy",
  type: "policy",
  source: "google-drive",
  sourceId: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms",
  language: "en",
  isActive: true,
  collaborators: [ObjectId],
  permissions: {
    public: false,
    orgLevel: true,
    restrictedUsers: []
  },
  metadata: {
    author: "HR Department",
    department: "Human Resources",
    approvalStatus: "approved",
    approvedBy: ObjectId,
    approvedAt: ISODate,
    nextReviewDate: ISODate,
    version: "2.1",
    externalUrl: "https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
  },
  status: "active"
}
```

#### 4. `document_versions`
Individual document versions with processing status.

```javascript
{
  _id: ObjectId,
  docId: ObjectId,
  s3Key: "documents/org123/doc456/v1/policy.pdf",
  textPath: "documents/org123/doc456/v1/extracted_text.txt",
  normalizedTextSummary: "Employee privacy policy outlining data collection...",
  createdAt: ISODate,
  processedAt: ISODate,
  
  // Additional fields
  filename: "Employee_Privacy_Policy_v2.1.pdf",
  contentType: "application/pdf",
  size: 2048576, // bytes
  hash: "sha256:abc123...",
  ocrMetadata: {
    engine: "aws-textract",
    confidence: 0.95,
    language: "en",
    pageCount: 12,
    extractionTime: 5432 // milliseconds
  },
  processingStatus: "ready",
  uploadedBy: ObjectId,
  isLatest: true
}
```

#### 5. `document_clauses`
Parsed document clauses for fine-grained analysis.

```javascript
{
  _id: ObjectId,
  versionId: ObjectId,
  clauseText: "Personal data collected includes name, email address, and job title as necessary for employment purposes.",
  start: 1250, // character position
  end: 1389,
  clauseHash: "sha256:def456...",
  
  // Additional fields
  clauseNumber: "3.2.1",
  clauseType: "paragraph",
  pageNumber: 3,
  confidence: 0.92,
  language: "en",
  parent: ObjectId, // parent clause
  children: [ObjectId],
  metadata: {
    fontSize: 12,
    isBold: false,
    isItalic: false,
    indentLevel: 2,
    listType: "numbered"
  }
}
```

#### 6. `connectors`
External platform integrations and sync status.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  type: "google-drive",
  encryptedCredentials: "encrypted_json_credentials",
  lastSynced: ISODate,
  status: "connected",
  
  // Additional fields
  name: "HR Google Drive",
  description: "Main HR department document repository",
  connectionId: "conn_abc123",
  config: {
    autoSync: true,
    syncFrequency: "hourly",
    documentTypes: ["pdf", "docx", "txt"],
    folderFilters: ["/HR/Policies", "/Legal/Contracts"],
    excludePatterns: ["*temp*", "*draft*"]
  },
  sync: {
    status: "completed",
    lastSync: ISODate,
    nextSync: ISODate,
    totalDocuments: 1247,
    newDocuments: 3,
    updatedDocuments: 8,
    failedDocuments: 0
  },
  webhooks: {
    enabled: true,
    url: "https://api.poligap.com/webhooks/google-drive",
    secret: "webhook_secret",
    lastReceived: ISODate
  },
  health: "healthy",
  connectedAt: ISODate,
  connectedBy: ObjectId
}
```

#### 7. `analysis_jobs`
Analysis job tracking and orchestration.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  createdBy: ObjectId,
  docIds: [ObjectId, ObjectId],
  status: "completed",
  steps: [
    {
      name: "document_parsing",
      status: "completed",
      startedAt: ISODate,
      completedAt: ISODate
    },
    {
      name: "embedding_generation", 
      status: "completed",
      startedAt: ISODate,
      completedAt: ISODate
    },
    {
      name: "compliance_analysis",
      status: "completed", 
      startedAt: ISODate,
      completedAt: ISODate
    }
  ],
  resultRef: "analysis_result_abc123",
  
  // Additional fields
  name: "Q3 Policy Review",
  description: "Quarterly compliance analysis of all HR policies",
  jobType: "bulk_analysis",
  priority: "normal",
  frameworks: ["GDPR", "CCPA", "SOX"],
  config: {
    includeGapAnalysis: true,
    includeRecommendations: true,
    confidenceThreshold: 0.8,
    customRules: [ObjectId]
  },
  progress: {
    currentStep: 3,
    totalSteps: 3,
    percentage: 100,
    estimatedTimeRemaining: 0
  },
  startedAt: ISODate,
  completedAt: ISODate,
  triggeredBy: "user"
}
```

#### 8. `document_analysis`
Compliance analysis results for document versions.

```javascript
{
  _id: ObjectId,
  docVersionId: ObjectId,
  complianceScore: 85, // 0-100
  gaps: [
    {
      id: "gap_001",
      issue: "Missing data retention period specification",
      severity: "medium",
      recommendation: "Add specific retention periods for different data types",
      framework: "GDPR",
      ruleId: "art_5_1_e",
      clauseIds: [ObjectId],
      confidence: 0.87,
      category: "data_governance",
      remediation: {
        effort: "medium",
        timeline: "2-4 weeks",
        priority: 2,
        assignedTo: ObjectId
      }
    }
  ],
  frameworks: ["GDPR", "CCPA"],
  
  // Additional fields
  analysisJobId: ObjectId,
  analysisDate: ISODate,
  analysisVersion: "v2.1.0",
  overallRiskLevel: "medium",
  recommendations: [
    {
      id: "rec_001",
      title: "Implement Data Retention Schedule",
      description: "Create and document specific retention periods for different categories of personal data",
      priority: "high",
      category: "data_governance",
      effort: "medium",
      impact: "high",
      timeline: "4-6 weeks",
      framework: "GDPR",
      relatedGaps: ["gap_001"]
    }
  ],
  ruleResults: [
    {
      ruleId: "gdpr_art_5_1_e",
      ruleName: "Data Retention Limitation",
      framework: "GDPR",
      status: "fail",
      confidence: 0.87,
      message: "No specific retention periods found",
      evidence: ["Section 4.2 mentions retention but lacks specifics"],
      clauseIds: [ObjectId]
    }
  ],
  summary: {
    totalRules: 45,
    passedRules: 38,
    failedRules: 5,
    warningRules: 2,
    criticalIssues: 1,
    confidenceScore: 0.89
  },
  llmAnalysis: {
    model: "gpt-4",
    prompt: "Analyze this privacy policy for GDPR compliance...",
    response: "The policy demonstrates good coverage of GDPR requirements...",
    confidence: 0.91,
    processingTime: 12500
  }
}
```

#### 9. `actions` (Tasking)
Task management for compliance remediation.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  title: "Update Data Retention Policy",
  description: "Add specific retention periods for different data types as identified in gap analysis",
  type: "compliance_gap",
  status: "in_progress",
  priority: "high",
  assignedTo: ObjectId,
  createdBy: ObjectId,
  dueDate: ISODate,
  relatedDocuments: [ObjectId],
  relatedAnalysis: ObjectId,
  tags: ["gdpr", "data_retention", "urgent"],
  comments: [
    {
      id: "comment_001",
      userId: ObjectId,
      comment: "Started working on this. Will have draft by Friday.",
      createdAt: ISODate
    }
  ],
  attachments: [
    {
      id: "att_001",
      filename: "retention_schedule_draft.docx",
      s3Key: "attachments/org123/action456/retention_schedule_draft.docx",
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      size: 45632,
      uploadedBy: ObjectId,
      uploadedAt: ISODate
    }
  ],
  workflow: {
    currentStep: "review",
    steps: [
      {
        id: "draft",
        name: "Create Draft",
        status: "completed",
        assignedTo: ObjectId,
        completedAt: ISODate
      },
      {
        id: "review",
        name: "Legal Review",
        status: "in_progress",
        assignedTo: ObjectId
      },
      {
        id: "approval",
        name: "Management Approval",
        status: "pending",
        assignedTo: ObjectId
      }
    ]
  },
  createdAt: ISODate,
  updatedAt: ISODate
}
```

#### 10. `audit` (Append-only)
Comprehensive audit trail for security and compliance.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  userId: ObjectId,
  action: "document.analysis_completed",
  resourceType: "document",
  resourceId: "doc_123",
  details: {
    documentTitle: "Employee Privacy Policy",
    analysisScore: 85,
    frameworks: ["GDPR", "CCPA"],
    gapsFound: 3,
    processingTime: 45000
  },
  ipAddress: "192.168.1.100",
  userAgent: "Mozilla/5.0...",
  timestamp: ISODate,
  
  // Additional fields
  sessionId: "sess_abc123",
  correlationId: "corr_def456",
  severity: "info",
  source: "api",
  metadata: {
    version: "v1.0.0",
    environment: "production",
    feature: "compliance_analysis"
  }
}
```

#### 11. `reports`
Generated compliance reports and exports.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  title: "Q3 2024 Compliance Summary",
  description: "Quarterly compliance analysis report covering all organizational policies",
  templateId: ObjectId,
  createdBy: ObjectId,
  status: "completed",
  format: "pdf",
  filters: {
    dateRange: {
      start: ISODate("2024-07-01"),
      end: ISODate("2024-09-30")
    },
    frameworks: ["GDPR", "CCPA", "SOX"],
    documentTypes: ["policy", "procedure"]
  },
  s3Key: "reports/org123/q3_2024_compliance_summary.pdf",
  
  // Additional fields
  reportType: "compliance_summary",
  config: {
    includeDocuments: [ObjectId],
    includeFrameworks: ["GDPR", "CCPA"],
    groupBy: ["department", "framework"],
    sortBy: "complianceScore"
  },
  generation: {
    startedAt: ISODate,
    completedAt: ISODate,
    processingTime: 125000,
    retryCount: 0
  },
  sharing: {
    isPublic: false,
    sharedWith: [ObjectId],
    expiresAt: ISODate,
    downloadCount: 3
  },
  size: 2048576,
  createdAt: ISODate
}
```

#### 12. `events` (Activity Feed)
Real-time activity feed for dashboard and notifications.

```javascript
{
  _id: ObjectId,
  orgId: ObjectId,
  userId: ObjectId,
  type: "document.uploaded",
  title: "New Document Uploaded",
  description: "Privacy Policy v2.1 uploaded by John Smith",
  entityType: "document",
  entityId: ObjectId,
  timestamp: ISODate,
  
  // Additional fields
  severity: "info",
  category: "document",
  metadata: {
    changes: {
      status: "uploaded"
    },
    source: "google-drive"
  },
  isRead: false,
  readBy: [ObjectId],
  isSystem: false,
  visibility: "org",
  relatedEvents: [ObjectId]
}
```

### Indexes

Each collection has optimized indexes for common query patterns:

- **users**: email (unique), orgId, roles, createdAt
- **orgs**: name, billingPlan, createdAt  
- **documents**: orgId + title, owner + createdAt, platform, tags, title (text)
- **document_versions**: docId + createdAt, s3Key (unique), processedAt
- **document_clauses**: versionId, clauseHash, start + end, clauseText (text)
- **connectors**: orgId + type, status, lastSynced
- **analysis_jobs**: orgId + status, createdBy + createdAt, docIds, status + createdAt
- **document_analysis**: docVersionId (unique), complianceScore, frameworks, gaps.severity
- **actions**: orgId + assignedTo, status + dueDate, priority + createdAt, type
- **audit**: orgId + timestamp, userId + timestamp, action + timestamp, resourceType + resourceId
- **reports**: orgId + status, createdBy + createdAt, templateId, status + createdAt
- **events**: orgId + timestamp, userId + timestamp, type + timestamp, entityType + entityId

## AstraDB Tables

### Vector Embeddings

#### `embeddings` Table
High-performance vector storage for semantic search and RAG operations.

**Schema:**
- `orgId` (partition key) - Organization identifier
- `docId` (clustering key) - Document identifier  
- `versionId` - Document version identifier
- `chunkId` - Text chunk identifier
- `embedding` (vector) - Dense vector representation
- `textSnippet` - Original text chunk
- `metadata` (json) - Chunk metadata including clauseId, offset, language
- `createdAt` - Timestamp

**Example Record:**
```json
{
  "orgId": "org_123",
  "docId": "doc_456", 
  "versionId": "ver_789",
  "chunkId": "chunk_001",
  "embedding": [0.1, -0.3, 0.7, ...], // 1536-dimensional vector
  "textSnippet": "Personal data collected includes name, email address, and job title as necessary for employment purposes.",
  "metadata": {
    "clauseId": "clause_abc123",
    "offset": 1250,
    "language": "en",
    "chunkSize": 512,
    "model": "text-embedding-ada-002",
    "confidence": 0.95
  },
  "createdAt": "2024-08-09T10:30:00Z"
}
```

**Usage Patterns:**
1. **Semantic Search**: Find top-k most similar vectors for user queries
2. **RAG Operations**: Retrieve relevant context for LLM analysis  
3. **Bulk Operations**: Efficient deletion when document versions are removed
4. **High Throughput**: Optimized for concurrent read operations during analysis

**Indexes:**
- Primary key: (orgId, docId, chunkId)
- Vector index on `embedding` for similarity search
- Secondary index on `versionId` for bulk operations
- Secondary index on `createdAt` for temporal queries

## Data Flow and Relationships

### Document Processing Pipeline
1. Document uploaded → `documents` + `document_versions` created
2. OCR processing → `document_versions.textPath` populated
3. Clause parsing → `document_clauses` created
4. Embedding generation → `embeddings` table populated
5. Analysis execution → `document_analysis` created
6. Results notification → `events` + `audit` entries

### Async Processing Architecture
- **Message Topics**: Document lifecycle events trigger background processing
- **Worker Coordination**: Distributed workers process jobs with retry logic
- **Dead Letter Queues**: Failed jobs moved to DLQ for manual intervention
- **Progress Tracking**: Real-time status updates via `analysis_jobs`

### Cross-Collection Relationships
- `users.orgId` → `orgs._id`
- `documents.owner` → `users._id` 
- `documents.versions` → `document_versions._id`
- `document_clauses.versionId` → `document_versions._id`
- `analysis_jobs.docIds` → `documents._id`
- `document_analysis.docVersionId` → `document_versions._id`
- `actions.relatedDocuments` → `documents._id`
- `embeddings.docId` → `documents._id` (cross-database)

This schema design optimizes for both operational efficiency and analytical capabilities while maintaining data consistency and audit compliance.
