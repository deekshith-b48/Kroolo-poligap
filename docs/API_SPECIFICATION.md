# Poligap API Specification

## Base URL
```
Production: https://api.poligap.com/v1
Development: http://localhost:3000/api/v1
```

## Authentication
All API requests require authentication via JWT Bearer token:
```
Authorization: Bearer <jwt_token>
```

## Standard Response Format
```json
{
  "success": true|false,
  "data": {},
  "message": "Human-readable message",
  "timestamp": "2024-08-09T12:00:00Z",
  "requestId": "req_123456789"
}
```

## Error Codes
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (authentication required)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

---

## Endpoints

### Authentication

#### POST /auth/login
Login with OAuth or email/password

**Request:**
```json
{
  "provider": "google|github|microsoft|email",
  "code": "oauth_authorization_code", // for OAuth
  "email": "user@example.com", // for email login
  "password": "password123" // for email login
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "user@example.com",
      "name": "John Doe",
      "organizationId": "org_456",
      "role": "admin"
    },
    "accessToken": "jwt_token_here",
    "refreshToken": "refresh_token_here",
    "expiresIn": 900
  }
}
```

#### POST /auth/refresh
Refresh access token

**Request:**
```json
{
  "refreshToken": "refresh_token_here"
}
```

### Dashboard

#### GET /dashboard/overview
Get dashboard overview data

**Response:**
```json
{
  "success": true,
  "data": {
    "complianceScore": 85,
    "totalDocuments": 1247,
    "activePlatforms": 5,
    "pendingActions": 12,
    "trends": {
      "scoreChange": "+3",
      "documentsChange": "+45",
      "actionsChange": "-2"
    },
    "frameworks": {
      "GDPR": { "score": 88, "status": "compliant" },
      "HIPAA": { "score": 82, "status": "needs_attention" },
      "SOC2": { "score": 90, "status": "compliant" }
    },
    "recentAnalyses": [
      {
        "id": "analysis_123",
        "framework": "GDPR",
        "score": 78,
        "documentsAnalyzed": 45,
        "createdAt": "2024-08-09T10:30:00Z"
      }
    ],
    "alerts": [
      {
        "type": "warning",
        "message": "Slack integration requires reconnection",
        "severity": "medium",
        "actionUrl": "/integrations/slack"
      }
    ]
  }
}
```

### Document Management

#### GET /documents
List documents with filtering and pagination

**Query Parameters:**
- `page` (default: 1)
- `limit` (default: 20, max: 100)
- `search` - Text search
- `type` - Document type filter
- `source` - Source platform filter
- `status` - Processing status filter
- `sort` - Sort field (title, createdAt, complianceScore)
- `order` - Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": {
    "documents": [
      {
        "id": "doc_123",
        "title": "Privacy Policy v2.1",
        "type": "policy",
        "source": "github",
        "status": "processed",
        "complianceScore": 85,
        "riskLevel": "low",
        "lastAnalyzed": "2024-08-09T10:30:00Z",
        "size": 1048576,
        "tags": ["privacy", "gdpr"],
        "createdAt": "2024-08-01T09:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1247,
      "totalPages": 63,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

#### POST /documents/upload
Upload a new document

**Request:** Multipart form data
- `file` - Document file (PDF, DOCX, TXT)
- `title` - Document title (optional)
- `type` - Document type (optional)
- `tags` - Comma-separated tags (optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "documentId": "doc_new_123",
    "status": "uploaded",
    "processingStatus": "queued",
    "estimatedProcessingTime": 120,
    "metadata": {
      "filename": "policy.pdf",
      "size": 1048576,
      "mimeType": "application/pdf"
    }
  }
}
```

#### GET /documents/{id}
Get document details

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "doc_123",
    "title": "Privacy Policy v2.1",
    "type": "policy",
    "source": "github",
    "status": "processed",
    "content": {
      "originalText": "Full document text...",
      "normalizedText": "Processed text...",
      "wordCount": 2450,
      "language": "en"
    },
    "analysis": {
      "complianceScore": 85,
      "riskLevel": "low",
      "lastAnalyzed": "2024-08-09T10:30:00Z",
      "frameworks": ["GDPR", "HIPAA"],
      "gaps": [
        {
          "framework": "GDPR",
          "rule": "Article 25",
          "severity": "medium",
          "description": "Data protection by design principles not explicitly mentioned"
        }
      ]
    },
    "versions": [
      {
        "version": 2,
        "updatedAt": "2024-08-09T10:30:00Z",
        "changes": "Updated consent mechanisms"
      }
    ]
  }
}
```

### Analysis

#### POST /analyze/documents
Start document analysis

**Request:**
```json
{
  "documentIds": ["doc_123", "doc_456"],
  "frameworks": ["GDPR", "HIPAA", "SOC2"],
  "analysisType": "comprehensive|quick|targeted",
  "priority": "low|normal|high"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "analysisId": "analysis_789",
    "status": "queued",
    "estimatedCompletion": "2024-08-09T12:15:00Z",
    "queuePosition": 3,
    "documentsToAnalyze": 2,
    "frameworksToCheck": 3
  }
}
```

#### GET /analyze/{analysisId}/status
Get analysis status and progress

**Response:**
```json
{
  "success": true,
  "data": {
    "analysisId": "analysis_789",
    "status": "processing|completed|failed",
    "progress": 65,
    "currentStep": "Analyzing GDPR compliance rules",
    "startedAt": "2024-08-09T12:00:00Z",
    "estimatedCompletion": "2024-08-09T12:15:00Z",
    "results": {
      "GDPR": {
        "score": 78,
        "riskLevel": "medium",
        "gapsFound": 5,
        "recommendationsGenerated": 8,
        "status": "completed"
      },
      "HIPAA": {
        "score": null,
        "status": "processing"
      }
    }
  }
}
```

#### GET /analyze/{analysisId}/results
Get detailed analysis results

**Response:**
```json
{
  "success": true,
  "data": {
    "analysisId": "analysis_789",
    "overallScore": 82,
    "riskLevel": "medium",
    "documentsAnalyzed": 2,
    "processingTime": 145,
    "frameworks": {
      "GDPR": {
        "score": 78,
        "riskLevel": "medium",
        "findings": [
          {
            "rule": "Article 6 - Lawfulness",
            "severity": "high",
            "description": "No clear lawful basis for processing specified",
            "evidence": ["Line 45-47 in Privacy Policy"],
            "confidence": 0.92
          }
        ],
        "recommendations": [
          {
            "category": "legal_basis",
            "priority": "high",
            "description": "Add explicit lawful basis section",
            "estimatedEffort": "2-4 hours",
            "resources": ["GDPR compliance template"]
          }
        ]
      }
    }
  }
}
```

### Platform Integrations

#### GET /platforms/available
Get list of available platform integrations

**Response:**
```json
{
  "success": true,
  "data": {
    "platforms": [
      {
        "id": "github",
        "name": "GitHub",
        "description": "Code repositories and documentation",
        "capabilities": ["documents", "webhooks", "realtime"],
        "authType": "oauth2",
        "supportedFormats": ["md", "txt", "json", "yaml"],
        "icon": "https://cdn.poligap.com/icons/github.svg"
      },
      {
        "id": "notion",
        "name": "Notion",
        "description": "Team workspace and documentation",
        "capabilities": ["documents", "webhooks"],
        "authType": "oauth2",
        "supportedFormats": ["notion_page", "md"],
        "icon": "https://cdn.poligap.com/icons/notion.svg"
      }
    ]
  }
}
```

#### POST /platforms/connect
Connect to a platform

**Request:**
```json
{
  "platform": "github",
  "oauthCode": "oauth_authorization_code",
  "config": {
    "repositories": ["org/repo1", "org/repo2"],
    "autoSync": true,
    "webhooks": true,
    "includePaths": ["docs/**", "policies/**"],
    "excludePaths": ["node_modules/**"]
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "connectionId": "conn_456",
    "platform": "github",
    "status": "connected",
    "permissions": ["read:repo", "read:org"],
    "config": {
      "webhookUrl": "https://api.poligap.com/webhooks/github/conn_456",
      "autoSync": true,
      "syncFrequency": "realtime"
    },
    "discoveredDocuments": 23
  }
}
```

#### GET /platforms/connections
Get all platform connections

**Response:**
```json
{
  "success": true,
  "data": {
    "connections": [
      {
        "id": "conn_456",
        "platform": "github",
        "status": "connected",
        "health": "healthy",
        "lastSync": "2024-08-09T11:45:00Z",
        "documentsImported": 247,
        "metrics": {
          "syncDuration": 23,
          "errorCount": 0,
          "webhooksReceived": 156
        }
      }
    ],
    "summary": {
      "totalConnections": 5,
      "activeConnections": 4,
      "totalDocuments": 1247,
      "lastSyncDate": "2024-08-09T11:45:00Z"
    }
  }
}
```

#### DELETE /platforms/connections/{id}
Disconnect a platform

**Response:**
```json
{
  "success": true,
  "message": "Platform disconnected successfully"
}
```

### Compliance Rules

#### GET /rules/frameworks
Get available compliance frameworks

**Response:**
```json
{
  "success": true,
  "data": {
    "frameworks": [
      {
        "id": "gdpr",
        "name": "General Data Protection Regulation",
        "version": "2018",
        "description": "EU data protection regulation",
        "rulesCount": 99,
        "categories": ["data_protection", "privacy_rights", "consent"],
        "applicableRegions": ["EU", "EEA"],
        "lastUpdated": "2024-01-15T00:00:00Z"
      }
    ]
  }
}
```

#### GET /rules/{framework}
Get rules for a specific framework

**Query Parameters:**
- `category` - Filter by rule category
- `severity` - Filter by severity level

**Response:**
```json
{
  "success": true,
  "data": {
    "framework": "gdpr",
    "rules": [
      {
        "id": "gdpr_art_6",
        "article": "Article 6",
        "title": "Lawfulness of processing",
        "category": "lawful_basis",
        "description": "Processing of personal data shall be lawful only if...",
        "requirements": [
          "Consent of the data subject",
          "Processing necessary for performance of contract",
          "Compliance with legal obligation"
        ],
        "keywords": ["consent", "lawful basis", "processing"],
        "severity": "high",
        "checkpoints": [
          "Verify lawful basis is documented",
          "Ensure basis is communicated to data subjects"
        ]
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 99
    }
  }
}
```

### Reports

#### GET /reports/templates
Get available report templates

**Response:**
```json
{
  "success": true,
  "data": {
    "templates": [
      {
        "id": "compliance_summary",
        "name": "Compliance Summary Report",
        "description": "Executive overview of compliance status",
        "category": "executive",
        "formats": ["pdf", "excel", "json"],
        "parameters": [
          {
            "name": "dateRange",
            "type": "select",
            "options": ["last_7_days", "last_30_days", "last_quarter"],
            "required": true
          },
          {
            "name": "frameworks",
            "type": "multiselect",
            "options": ["GDPR", "HIPAA", "SOC2"],
            "required": false
          }
        ]
      }
    ]
  }
}
```

#### POST /reports/generate
Generate a new report

**Request:**
```json
{
  "templateId": "compliance_summary",
  "format": "pdf",
  "parameters": {
    "dateRange": "last_30_days",
    "frameworks": ["GDPR", "HIPAA"],
    "includeRecommendations": true
  },
  "delivery": {
    "method": "download|email",
    "recipients": ["user@example.com"] // if email delivery
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "reportId": "report_123",
    "status": "generating",
    "estimatedCompletion": "2024-08-09T12:05:00Z",
    "downloadUrl": null,
    "format": "pdf"
  }
}
```

#### GET /reports/{reportId}/status
Get report generation status

**Response:**
```json
{
  "success": true,
  "data": {
    "reportId": "report_123",
    "status": "completed|generating|failed",
    "progress": 100,
    "downloadUrl": "https://api.poligap.com/reports/report_123/download",
    "expiresAt": "2024-08-16T12:05:00Z",
    "fileSize": 2048576
  }
}
```

### Notifications

#### GET /notifications
Get user notifications

**Query Parameters:**
- `status` - Filter by read/unread status
- `type` - Filter by notification type
- `limit` - Number of notifications to return

**Response:**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "notif_123",
        "type": "analysis_completed",
        "title": "GDPR Analysis Completed",
        "message": "Your compliance analysis for 5 documents has been completed",
        "status": "unread",
        "data": {
          "analysisId": "analysis_789",
          "complianceScore": 85
        },
        "createdAt": "2024-08-09T12:00:00Z"
      }
    ],
    "summary": {
      "total": 45,
      "unread": 12
    }
  }
}
```

#### PUT /notifications/{id}/read
Mark notification as read

**Response:**
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

### Settings

#### GET /settings/organization
Get organization settings

**Response:**
```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "org_456",
      "name": "Acme Corporation",
      "domain": "acme.com",
      "settings": {
        "defaultFrameworks": ["GDPR", "SOC2"],
        "autoAnalysis": true,
        "retentionPeriod": 365,
        "complianceThreshold": 80,
        "notificationChannels": ["email", "slack"]
      },
      "subscription": {
        "plan": "professional",
        "status": "active",
        "documentsLimit": 10000,
        "usersLimit": 50,
        "expiresAt": "2024-12-31T23:59:59Z"
      }
    }
  }
}
```

#### PUT /settings/organization
Update organization settings

**Request:**
```json
{
  "settings": {
    "defaultFrameworks": ["GDPR", "HIPAA", "SOC2"],
    "autoAnalysis": true,
    "retentionPeriod": 730,
    "complianceThreshold": 85
  }
}
```

---

## WebSocket Events

Connect to: `wss://api.poligap.com/ws`

### Client Events
```json
// Subscribe to organization updates
{
  "type": "subscribe",
  "channel": "organization:org_456"
}

// Subscribe to analysis updates
{
  "type": "subscribe", 
  "channel": "analysis:analysis_789"
}
```

### Server Events
```json
// Analysis progress update
{
  "type": "analysis.progress",
  "data": {
    "analysisId": "analysis_789",
    "progress": 65,
    "currentStep": "Processing GDPR rules"
  }
}

// Document processed
{
  "type": "document.processed",
  "data": {
    "documentId": "doc_123",
    "status": "completed",
    "complianceScore": 85
  }
}

// Platform sync update
{
  "type": "platform.sync",
  "data": {
    "connectionId": "conn_456",
    "platform": "github",
    "documentsAdded": 3,
    "documentsUpdated": 1
  }
}
```

## Rate Limits

- **Authentication**: 10 requests per minute per IP
- **Document Upload**: 5 requests per minute per user
- **Analysis**: 3 requests per minute per organization
- **General API**: 1000 requests per hour per user
- **WebSocket**: 100 connections per organization

## SDK Examples

### JavaScript/TypeScript
```typescript
import { PoligapClient } from '@poligap/sdk';

const client = new PoligapClient({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.poligap.com/v1'
});

// Upload document
const document = await client.documents.upload({
  file: fileBuffer,
  title: 'Privacy Policy',
  type: 'policy'
});

// Start analysis
const analysis = await client.analyze.documents({
  documentIds: [document.id],
  frameworks: ['GDPR', 'HIPAA']
});

// Get results
const results = await client.analyze.getResults(analysis.analysisId);
```

### Python
```python
from poligap_sdk import PoligapClient

client = PoligapClient(
    api_key='your-api-key',
    base_url='https://api.poligap.com/v1'
)

# Upload document
document = client.documents.upload(
    file=open('policy.pdf', 'rb'),
    title='Privacy Policy',
    type='policy'
)

# Start analysis
analysis = client.analyze.documents(
    document_ids=[document['id']],
    frameworks=['GDPR', 'HIPAA']
)

# Get results
results = client.analyze.get_results(analysis['analysisId'])
```
