# Poligap — Complete Architecture & Engineering Specification

## Table of Contents
1. [High-level Architecture](#1-high-level-architecture)
2. [Global Services & Contracts](#2-global-services--contracts)
3. [Page-by-Page Workflows](#3-page-by-page-workflows)
4. [Data Model](#4-data-model)
5. [Async Flows & Integrations](#5-async-flows--integrations)
6. [Security & Scaling](#6-security--scaling)

---

## 1) High-level Architecture

### Core Components

**Frontend (Next.js 14+ with App Router)**
- Server-side rendering for SEO and performance
- Real-time updates via WebSockets/Server-Sent Events
- Progressive Web App capabilities
- TypeScript for type safety

**API Gateway / BFF (Node.js/Fastify)**
- Authentication & authorization middleware
- Request/response transformation
- Rate limiting and throttling
- API versioning and documentation

**Backend Microservices**

1. **Document Ingest & OCR Service** (Python/FastAPI)
   - PDF/image processing with Tesseract/AWS Textract
   - Document classification and metadata extraction
   - File format conversion and normalization

2. **Text Normalization + Parser Service** (Node.js/Python)
   - Clause splitting and semantic segmentation
   - Language detection and translation
   - Content sanitization and deduplication

3. **AI Orchestrator** (Python/LangChain)
   - LLM calls with context management
   - RAG pipeline with vector similarity search
   - Prompt engineering and response validation

4. **Compliance Engine** (Node.js/Drools)
   - Rule engine for compliance frameworks
   - Risk scoring algorithms
   - Gap analysis and recommendations

5. **Sync & Integrations Service** (Node.js)
   - OAuth connectors for platforms
   - Webhook handlers and event processing
   - Data synchronization and conflict resolution

6. **Notifications Service** (Node.js)
   - Multi-channel notifications (email/SMS/Slack)
   - Template management and personalization
   - Delivery tracking and retry logic

7. **Reporting Service** (Python/Node.js)
   - Dashboard data aggregation
   - Export functionality (PDF/Excel/CSV)
   - Scheduled report generation

### Databases

**MongoDB Collections**
- `users` - User profiles, roles, preferences
- `organizations` - Company/team metadata
- `documents` - Document metadata and versions
- `rules` - Compliance rules and frameworks
- `analyses` - Analysis results and history
- `integrations` - Platform connections
- `notifications` - Message queue and history
- `audit_logs` - System activity tracking

**AstraDB Tables**
- `document_embeddings` - Vector storage for semantic search
- `compliance_vectors` - Rule embeddings for matching
- `analytics_events` - Time-series data for metrics
- `session_cache` - Temporary data storage

### Infrastructure

**Object Storage (S3/MinIO)**
```
s3://poligap/
├── {orgId}/
│   ├── documents/
│   │   ├── {docId}/
│   │   │   ├── original.pdf
│   │   │   ├── processed/
│   │   │   │   ├── text.json
│   │   │   │   ├── metadata.json
│   │   │   │   └── embeddings.bin
│   │   │   └── versions/
│   │   └── exports/
│   └── templates/
└── system/
    ├── compliance-rules/
    └── ml-models/
```

**Message Queue Topics**
- `document.uploaded`
- `document.processed`
- `analysis.requested`
- `analysis.completed`
- `integration.sync`
- `notification.send`
- `webhook.received`

---

## 2) Global Services & Contracts

### Authentication Service

**JWT Token Structure**
```json
{
  "sub": "user_id",
  "org": "organization_id",
  "roles": ["admin", "analyst"],
  "permissions": ["read", "write", "analyze"],
  "exp": 1693440000,
  "iat": 1693436400
}
```

**RBAC Permissions Matrix**
```
Role        | Read | Write | Analyze | Admin | Integrate
------------|------|-------|---------|-------|----------
Viewer      | ✓    | ✗     | ✗       | ✗     | ✗
Analyst     | ✓    | ✓     | ✓       | ✗     | ✗
Admin       | ✓    | ✓     | ✓       | ✓     | ✓
Super Admin | ✓    | ✓     | ✓       | ✓     | ✓
```

### API Standards

**Request/Response Format**
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully",
  "timestamp": "2024-08-09T12:00:00Z",
  "requestId": "req_123456789"
}
```

**Error Response Format**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": {
      "field": "platform",
      "reason": "Platform not supported"
    }
  },
  "timestamp": "2024-08-09T12:00:00Z",
  "requestId": "req_123456789"
}
```

### Message Queue Contracts

**Document Processing Event**
```json
{
  "eventType": "document.uploaded",
  "documentId": "doc_123",
  "organizationId": "org_456",
  "userId": "user_789",
  "metadata": {
    "filename": "policy.pdf",
    "size": 1048576,
    "mimeType": "application/pdf"
  },
  "timestamp": "2024-08-09T12:00:00Z"
}
```

**Analysis Request Event**
```json
{
  "eventType": "analysis.requested",
  "analysisId": "analysis_123",
  "organizationId": "org_456",
  "documentIds": ["doc_123", "doc_456"],
  "frameworks": ["GDPR", "HIPAA"],
  "priority": "high",
  "timestamp": "2024-08-09T12:00:00Z"
}
```

### LLM Service Contract

**Analysis Request**
```json
{
  "prompt": "Analyze compliance gaps",
  "context": {
    "documents": ["doc_123", "doc_456"],
    "frameworks": ["GDPR", "HIPAA"],
    "organization": "org_456"
  },
  "parameters": {
    "temperature": 0.3,
    "maxTokens": 2048,
    "model": "gpt-4"
  }
}
```

**Analysis Response**
```json
{
  "analysisId": "analysis_123",
  "results": {
    "complianceScore": 78,
    "riskLevel": "medium",
    "gaps": [
      {
        "framework": "GDPR",
        "article": "Article 25",
        "description": "Data protection by design missing",
        "severity": "high",
        "recommendations": ["Implement privacy controls"]
      }
    ]
  },
  "confidence": 0.92,
  "processingTime": 1.5
}
```

---

## 3) Page-by-Page Workflows

### 3.1) Dashboard Page (`/dashboard`)

**UI Components**
- Compliance score cards
- Platform connection status
- Recent analyses
- Action items queue
- Real-time notifications

**API Endpoints**

**GET /api/dashboard/overview**
```json
{
  "complianceScore": 85,
  "totalDocuments": 1247,
  "activePlatforms": 5,
  "pendingActions": 12,
  "recentAnalyses": [
    {
      "id": "analysis_123",
      "framework": "GDPR",
      "score": 78,
      "date": "2024-08-09"
    }
  ],
  "alerts": [
    {
      "type": "warning",
      "message": "Slack integration requires attention",
      "severity": "medium"
    }
  ]
}
```

**Workflow**
1. User navigates to dashboard
2. Frontend calls `/api/dashboard/overview`
3. API aggregates data from MongoDB collections
4. Real-time updates via WebSocket connection
5. Background refresh every 30 seconds

### 3.2) Document Analysis Page (`/analyze`)

**UI Components**
- Document upload/selection
- Framework selection
- Analysis progress tracker
- Results visualization
- Export functionality

**API Endpoints**

**POST /api/analyze/documents**
```json
// Request
{
  "documentIds": ["doc_123", "doc_456"],
  "frameworks": ["GDPR", "HIPAA", "SOC2"],
  "analysisType": "comprehensive",
  "priority": "normal"
}

// Response
{
  "analysisId": "analysis_789",
  "status": "queued",
  "estimatedCompletion": "2024-08-09T12:15:00Z",
  "queuePosition": 3
}
```

**GET /api/analyze/{analysisId}/status**
```json
{
  "analysisId": "analysis_789",
  "status": "processing",
  "progress": 65,
  "currentStep": "Analyzing GDPR compliance",
  "results": {
    "GDPR": {
      "score": 78,
      "gaps": 5,
      "recommendations": 8
    }
  }
}
```

**Workflow**
1. User selects documents and frameworks
2. Frontend calls `/api/analyze/documents`
3. API validates inputs and queues analysis job
4. Background service processes documents
5. AI Orchestrator analyzes compliance
6. Results stored in MongoDB and cached
7. Real-time progress updates via WebSocket

### 3.3) Platform Integration Page (`/integrations`)

**UI Components**
- Available platforms grid
- Connection status indicators
- Configuration forms
- Sync status and logs
- Webhook management

**API Endpoints**

**GET /api/platforms/available**
```json
{
  "platforms": [
    {
      "id": "github",
      "name": "GitHub",
      "description": "Code repositories and documentation",
      "capabilities": ["documents", "webhooks", "realtime"],
      "authType": "oauth2",
      "supportedFormats": ["md", "txt", "json"]
    }
  ]
}
```

**POST /api/platforms/connect**
```json
// Request
{
  "platform": "github",
  "oauthCode": "auth_code_123",
  "config": {
    "repositories": ["org/repo1", "org/repo2"],
    "autoSync": true,
    "webhooks": true
  }
}

// Response
{
  "connectionId": "conn_456",
  "status": "connected",
  "permissions": ["read:repo", "read:org"],
  "webhookUrl": "https://api.poligap.com/webhooks/github/conn_456"
}
```

**Workflow**
1. User initiates platform connection
2. Frontend redirects to OAuth provider
3. OAuth callback to `/api/platforms/oauth/callback`
4. API exchanges code for access token
5. Integration service tests connection
6. Webhook endpoints configured
7. Initial sync job queued

### 3.4) Document Management Page (`/documents`)

**UI Components**
- Document library with search/filter
- Upload interface
- Document viewer
- Version history
- Metadata editor

**API Endpoints**

**GET /api/documents**
```json
// Query parameters: page, limit, search, filter, sort
{
  "documents": [
    {
      "id": "doc_123",
      "title": "Privacy Policy v2.1",
      "type": "policy",
      "source": "github",
      "status": "processed",
      "complianceScore": 85,
      "lastAnalyzed": "2024-08-09T10:30:00Z",
      "size": 1048576,
      "tags": ["privacy", "gdpr"]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1247,
    "totalPages": 63
  }
}
```

**POST /api/documents/upload**
```json
// Multipart form data
{
  "documentId": "doc_new_123",
  "status": "uploaded",
  "processingStatus": "queued",
  "metadata": {
    "filename": "policy.pdf",
    "size": 1048576,
    "mimeType": "application/pdf"
  }
}
```

**Workflow**
1. User uploads or views documents
2. Frontend calls appropriate API endpoints
3. File uploaded to S3 storage
4. Document processing job queued
5. OCR and text extraction
6. Metadata stored in MongoDB
7. Vector embeddings generated and stored in AstraDB

### 3.5) Compliance Rules Page (`/rules`)

**UI Components**
- Framework selection
- Rule editor/viewer
- Custom rule builder
- Rule testing interface
- Import/export functionality

**API Endpoints**

**GET /api/rules/frameworks**
```json
{
  "frameworks": [
    {
      "id": "gdpr",
      "name": "GDPR",
      "version": "2018",
      "rules": 99,
      "coverage": [
        "data protection",
        "privacy rights",
        "consent management"
      ]
    }
  ]
}
```

**GET /api/rules/{framework}**
```json
{
  "framework": "gdpr",
  "rules": [
    {
      "id": "gdpr_art_6",
      "article": "Article 6",
      "title": "Lawfulness of processing",
      "description": "Processing is lawful only if...",
      "requirements": [
        "Consent of the data subject",
        "Processing necessary for contract",
        "Compliance with legal obligation"
      ],
      "keywords": ["consent", "lawful basis", "processing"],
      "severity": "high"
    }
  ]
}
```

### 3.6) Reports Page (`/reports`)

**UI Components**
- Report templates
- Custom report builder
- Export options
- Scheduled reports
- Report history

**API Endpoints**

**GET /api/reports/templates**
```json
{
  "templates": [
    {
      "id": "compliance_summary",
      "name": "Compliance Summary Report",
      "description": "Executive overview of compliance status",
      "formats": ["pdf", "excel", "json"],
      "parameters": ["dateRange", "frameworks", "platforms"]
    }
  ]
}
```

**POST /api/reports/generate**
```json
// Request
{
  "templateId": "compliance_summary",
  "parameters": {
    "dateRange": "last_30_days",
    "frameworks": ["GDPR", "HIPAA"],
    "format": "pdf"
  }
}

// Response
{
  "reportId": "report_123",
  "status": "generating",
  "estimatedCompletion": "2024-08-09T12:05:00Z",
  "downloadUrl": null
}
```

### 3.7) Settings Page (`/settings`)

**UI Components**
- Organization settings
- User preferences
- Notification configuration
- API keys management
- Billing information

**API Endpoints**

**GET /api/settings/organization**
```json
{
  "organization": {
    "id": "org_456",
    "name": "Acme Corp",
    "domain": "acme.com",
    "settings": {
      "defaultFrameworks": ["GDPR", "SOC2"],
      "autoAnalysis": true,
      "retentionPeriod": 365,
      "notificationChannels": ["email", "slack"]
    }
  }
}
```

**PUT /api/settings/organization**
```json
{
  "settings": {
    "defaultFrameworks": ["GDPR", "HIPAA", "SOC2"],
    "autoAnalysis": true,
    "retentionPeriod": 730
  }
}
```

---

## 4) Data Model

### 4.1) MongoDB Collections

**users**
```javascript
{
  _id: ObjectId,
  email: String, // unique
  name: String,
  avatar: String,
  provider: String, // google, github, microsoft
  organizationId: ObjectId,
  role: String, // admin, analyst, viewer
  permissions: [String],
  settings: {
    theme: String,
    language: String,
    notifications: {
      email: Boolean,
      slack: Boolean,
      inApp: Boolean
    }
  },
  lastLogin: Date,
  createdAt: Date,
  updatedAt: Date
}
```

**organizations**
```javascript
{
  _id: ObjectId,
  name: String,
  slug: String, // unique
  domain: String,
  settings: {
    defaultFrameworks: [String],
    autoAnalysis: Boolean,
    retentionPeriod: Number, // days
    complianceThreshold: Number,
    notificationChannels: [String]
  },
  subscription: {
    plan: String,
    status: String,
    documentsLimit: Number,
    usersLimit: Number,
    expiresAt: Date
  },
  createdAt: Date,
  updatedAt: Date
}
```

**documents**
```javascript
{
  _id: ObjectId,
  organizationId: ObjectId,
  title: String,
  filename: String,
  type: String, // policy, procedure, contract
  source: String, // upload, github, notion, etc.
  sourceId: String, // external document ID
  status: String, // uploaded, processing, processed, error
  
  content: {
    originalText: String,
    normalizedText: String,
    metadata: Object,
    language: String,
    wordCount: Number
  },
  
  storage: {
    originalPath: String,
    processedPath: String,
    size: Number,
    mimeType: String,
    checksum: String
  },
  
  analysis: {
    lastAnalyzed: Date,
    complianceScore: Number,
    riskLevel: String,
    frameworks: [String],
    gaps: [Object],
    recommendations: [Object]
  },
  
  versions: [{
    version: Number,
    updatedBy: ObjectId,
    updatedAt: Date,
    changes: String,
    checksum: String
  }],
  
  tags: [String],
  createdBy: ObjectId,
  createdAt: Date,
  updatedAt: Date
}
```

**platform_integrations**
```javascript
{
  _id: ObjectId,
  organizationId: ObjectId,
  platform: String, // github, notion, slack, etc.
  status: String, // connected, disconnected, error
  
  credentials: {
    encryptedToken: String,
    refreshToken: String,
    expiresAt: Date,
    scopes: [String]
  },
  
  config: {
    webhooksEnabled: Boolean,
    webhookUrl: String,
    autoSync: Boolean,
    syncFrequency: String,
    includePaths: [String],
    excludePaths: [String],
    documentTypes: [String]
  },
  
  metrics: {
    documentsImported: Number,
    lastSync: Date,
    syncDuration: Number,
    errorCount: Number,
    webhooksReceived: Number
  },
  
  createdAt: Date,
  updatedAt: Date
}
```

**analyses**
```javascript
{
  _id: ObjectId,
  analysisId: String, // unique
  organizationId: ObjectId,
  userId: ObjectId,
  
  input: {
    documentIds: [ObjectId],
    frameworks: [String],
    analysisType: String, // comprehensive, quick, targeted
    priority: String
  },
  
  status: String, // queued, processing, completed, failed
  progress: Number, // 0-100
  
  results: {
    complianceScore: Number,
    riskLevel: String,
    processingTime: Number,
    
    findings: [{
      framework: String,
      rule: String,
      severity: String,
      description: String,
      evidence: [String],
      confidence: Number
    }],
    
    recommendations: [{
      category: String,
      priority: String,
      description: String,
      estimatedEffort: String,
      resources: [String]
    }],
    
    gaps: [{
      framework: String,
      requirement: String,
      currentState: String,
      targetState: String,
      actions: [String]
    }]
  },
  
  createdAt: Date,
  completedAt: Date
}
```

**compliance_rules**
```javascript
{
  _id: ObjectId,
  framework: String, // GDPR, HIPAA, SOC2
  category: String,
  ruleId: String,
  
  definition: {
    title: String,
    description: String,
    requirements: [String],
    keywords: [String],
    severity: String
  },
  
  implementation: {
    checkpoints: [String],
    evidence: [String],
    tools: [String],
    references: [String]
  },
  
  version: String,
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 4.2) AstraDB Tables

**document_embeddings**
```sql
CREATE TABLE document_embeddings (
  document_id text PRIMARY KEY,
  organization_id text,
  chunk_id text,
  content text,
  embedding vector<float, 1536>,
  metadata map<text, text>,
  created_at timestamp
)
```

**compliance_vectors**
```sql
CREATE TABLE compliance_vectors (
  rule_id text PRIMARY KEY,
  framework text,
  embedding vector<float, 1536>,
  keywords list<text>,
  severity text,
  created_at timestamp
)
```

**analytics_events**
```sql
CREATE TABLE analytics_events (
  event_id text PRIMARY KEY,
  organization_id text,
  event_type text,
  timestamp timestamp,
  properties map<text, text>,
  user_id text,
  session_id text
) WITH CLUSTERING ORDER BY (timestamp DESC)
```

---

## 5) Async Flows & Integrations

### 5.1) Document Processing Pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant API as API Gateway
    participant Q as Message Queue
    participant OCR as OCR Service
    participant NLP as NLP Service
    participant AI as AI Orchestrator
    participant DB as MongoDB
    participant V as AstraDB

    U->>API: Upload document
    API->>DB: Store metadata
    API->>Q: Publish document.uploaded
    Q->>OCR: Process document
    OCR->>NLP: Extract & normalize text
    NLP->>AI: Generate embeddings
    AI->>V: Store vectors
    AI->>Q: Publish document.processed
    Q->>API: Notify completion
    API->>U: WebSocket update
```

### 5.2) Platform Sync Workflow

```mermaid
sequenceDiagram
    participant P as Platform (GitHub)
    participant W as Webhook Handler
    participant Q as Message Queue
    participant S as Sync Service
    participant API as API Gateway
    participant DB as MongoDB

    P->>W: Webhook: file changed
    W->>Q: Publish integration.sync
    Q->>S: Process sync event
    S->>P: Fetch updated content
    S->>DB: Update document
    S->>Q: Publish document.updated
    Q->>API: Notify subscribers
    API->>API: Trigger re-analysis
```

### 5.3) Analysis Workflow

```mermaid
sequenceDiagram
    participant U as User
    participant API as API Gateway
    participant Q as Message Queue
    participant AI as AI Orchestrator
    participant V as AstraDB
    participant DB as MongoDB

    U->>API: Request analysis
    API->>Q: Publish analysis.requested
    Q->>AI: Start analysis job
    AI->>V: Query similar documents
    AI->>AI: Generate compliance report
    AI->>DB: Store results
    AI->>Q: Publish analysis.completed
    Q->>API: Notify completion
    API->>U: Real-time update
```

### 5.4) Webhook Handlers

**GitHub Webhook**
```javascript
// POST /webhooks/github/{connectionId}
{
  "repository": {
    "full_name": "org/repo"
  },
  "commits": [{
    "added": ["docs/privacy-policy.md"],
    "modified": ["docs/terms.md"],
    "removed": []
  }]
}
```

**Notion Webhook**
```javascript
// POST /webhooks/notion/{connectionId}
{
  "object": "page",
  "event_type": "page.updated",
  "page": {
    "id": "page_123",
    "title": "Data Processing Agreement",
    "last_edited_time": "2024-08-09T12:00:00Z"
  }
}
```

---

## 6) Security & Scaling

### 6.1) Security Measures

**Authentication & Authorization**
- OAuth 2.0 / OIDC with major providers
- JWT tokens with short expiration (15 minutes)
- Refresh token rotation
- Multi-factor authentication support
- Session management with Redis

**Data Protection**
- End-to-end encryption for sensitive data
- Encrypted storage for credentials (AES-256)
- Field-level encryption for PII
- Secure key management (AWS KMS/HashiCorp Vault)
- Regular security audits and penetration testing

**API Security**
- Rate limiting (Redis-based)
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration
- API versioning

**Infrastructure Security**
- VPC with private subnets
- WAF and DDoS protection
- Regular dependency updates
- Container security scanning
- Infrastructure as Code (Terraform)

### 6.2) Scaling Strategy

**Horizontal Scaling**
- Microservices architecture
- Load balancers for API gateway
- Auto-scaling groups for services
- Database read replicas
- CDN for static assets

**Performance Optimization**
- Caching strategy (Redis)
- Database indexing optimization
- Async processing for heavy operations
- Connection pooling
- Query optimization

**Monitoring & Observability**
- OpenTelemetry tracing
- Prometheus metrics
- ELK stack for logging
- Health checks and alerting
- Performance monitoring (APM)

### 6.3) Acceptance Criteria

**Functional Requirements**
- [ ] Document upload and processing (PDF, DOCX, TXT)
- [ ] Platform integrations (GitHub, Notion, Slack, Confluence)
- [ ] AI-powered compliance analysis
- [ ] Real-time dashboard updates
- [ ] Report generation and export
- [ ] User management and RBAC
- [ ] Webhook support for real-time sync

**Non-Functional Requirements**
- [ ] 99.9% uptime SLA
- [ ] < 2 second page load times
- [ ] Support for 10,000+ documents per organization
- [ ] Concurrent user support (100+ users)
- [ ] API response time < 500ms (95th percentile)
- [ ] GDPR/HIPAA compliance for data handling
- [ ] Mobile-responsive design

**Quality Gates**
- [ ] 90%+ code coverage
- [ ] Security scan passing
- [ ] Performance tests passing
- [ ] E2E tests covering critical flows
- [ ] Documentation completeness
- [ ] Accessibility compliance (WCAG 2.1 AA)

**Deployment Requirements**
- [ ] CI/CD pipeline with automated testing
- [ ] Blue-green deployment strategy
- [ ] Database migration scripts
- [ ] Environment configuration management
- [ ] Rollback procedures
- [ ] Monitoring and alerting setup

---

This architecture specification provides a comprehensive foundation for implementing the Poligap AI-powered policy compliance platform. Each component is designed to be scalable, maintainable, and secure while providing the flexibility needed for future enhancements.
