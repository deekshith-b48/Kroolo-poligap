/**
 * PII Detection and Data Minimization Utilities
 * Implements sensitive data minimization requirements
 */

// Common PII patterns
const PII_PATTERNS = {
  // Email addresses
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  
  // Phone numbers (various formats)
  phone: /(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g,
  
  // Social Security Numbers
  ssn: /\b\d{3}-?\d{2}-?\d{4}\b/g,
  
  // Credit card numbers
  creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
  
  // Driver's license (simplified pattern)
  driversLicense: /\b[A-Z]{1,2}\d{6,8}\b/g,
  
  // IP addresses
  ipAddress: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
  
  // URLs with sensitive paths
  sensitiveUrl: /https?:\/\/[^\s]+(?:token|key|secret|password|auth)[^\s]*/gi,
  
  // API keys and tokens (common patterns)
  apiKey: /\b(?:api[_-]?key|access[_-]?token|secret[_-]?key|bearer[_-]?token)[\s=:]+[a-zA-Z0-9+/=]{16,}\b/gi
};

/**
 * Detect PII in text
 */
export function detectPII(text: string): {
  hasPII: boolean;
  detectedTypes: string[];
  matches: Array<{ type: string; value: string; position: number }>;
} {
  const matches: Array<{ type: string; value: string; position: number }> = [];
  const detectedTypes = new Set<string>();

  for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      matches.push({
        type,
        value: match[0],
        position: match.index
      });
      detectedTypes.add(type);
    }
  }

  return {
    hasPII: matches.length > 0,
    detectedTypes: Array.from(detectedTypes),
    matches
  };
}

/**
 * Redact PII from text for logging and storage
 */
export function redactPII(text: string, options: {
  preserveFormat?: boolean;
  customRedactionText?: string;
  keepLastFourDigits?: boolean;
} = {}): string {
  const { preserveFormat = true, customRedactionText = '[REDACTED]', keepLastFourDigits = false } = options;
  
  let redactedText = text;

  for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
    redactedText = redactedText.replace(pattern, (match) => {
      if (keepLastFourDigits && (type === 'creditCard' || type === 'ssn')) {
        const lastFour = match.slice(-4);
        return preserveFormat ? 
          `${customRedactionText}-${lastFour}` : 
          `${customRedactionText}${lastFour}`;
      }
      
      if (preserveFormat && type === 'email') {
        const [, domain] = match.split('@');
        return `${customRedactionText}@${domain}`;
      }
      
      return customRedactionText;
    });
  }

  return redactedText;
}

/**
 * Sanitize log data by removing PII
 */
export function sanitizeLogData(data: any): any {
  if (typeof data === 'string') {
    return redactPII(data);
  }
  
  if (Array.isArray(data)) {
    return data.map(item => sanitizeLogData(item));
  }
  
  if (typeof data === 'object' && data !== null) {
    const sanitized: any = {};
    
    for (const [key, value] of Object.entries(data)) {
      // Skip sensitive fields entirely
      if (isSensitiveField(key)) {
        sanitized[key] = '[REDACTED]';
        continue;
      }
      
      sanitized[key] = sanitizeLogData(value);
    }
    
    return sanitized;
  }
  
  return data;
}

/**
 * Check if a field name indicates sensitive data
 */
function isSensitiveField(fieldName: string): boolean {
  const sensitiveFields = [
    'password', 'passwd', 'pwd',
    'secret', 'token', 'key',
    'authorization', 'auth',
    'ssn', 'social_security',
    'credit_card', 'creditcard',
    'bank_account', 'routing_number',
    'api_key', 'access_token',
    'refresh_token', 'session_token',
    'private_key', 'certificate',
    'signature', 'hash'
  ];
  
  const lowerField = fieldName.toLowerCase();
  return sensitiveFields.some(sensitive => 
    lowerField.includes(sensitive) || sensitive.includes(lowerField)
  );
}

/**
 * Extract metadata from documents while minimizing PII exposure
 */
export function extractDocumentMetadata(content: string, filename: string): {
  metadata: {
    filename: string;
    size: number;
    wordCount: number;
    hashedContent: string;
    containsPII: boolean;
    piiTypes: string[];
  };
  sanitizedContent: string;
} {
  const piiDetection = detectPII(content);
  const sanitizedContent = redactPII(content, { preserveFormat: true });
  
  // Create content hash for deduplication
  const crypto = require('crypto');
  const hashedContent = crypto
    .createHash('sha256')
    .update(content)
    .digest('hex');
  
  return {
    metadata: {
      filename: filename,
      size: Buffer.byteLength(content, 'utf8'),
      wordCount: content.split(/\s+/).length,
      hashedContent,
      containsPII: piiDetection.hasPII,
      piiTypes: piiDetection.detectedTypes
    },
    sanitizedContent
  };
}

/**
 * Minimize user data for storage
 */
export function minimizeUserData(userData: any): {
  essential: any;
  hashedIdentifiers: any;
  sensitiveDataDetected: boolean;
} {
  const essential: any = {};
  const hashedIdentifiers: any = {};
  let sensitiveDataDetected = false;

  const allowedFields = [
    'id', 'orgId', 'roles', 'permissions',
    'createdAt', 'updatedAt', 'lastLogin',
    'preferences', 'settings'
  ];

  const hashableFields = [
    'email', 'username', 'phone'
  ];

  for (const [key, value] of Object.entries(userData)) {
    if (allowedFields.includes(key)) {
      essential[key] = value;
    } else if (hashableFields.includes(key) && typeof value === 'string') {
      hashedIdentifiers[`${key}Hash`] = hashIdentifier(value);
      sensitiveDataDetected = true;
    } else if (isSensitiveField(key)) {
      sensitiveDataDetected = true;
      // Don't store sensitive fields
    } else {
      // For other fields, check for PII
      if (typeof value === 'string') {
        const piiCheck = detectPII(value);
        if (piiCheck.hasPII) {
          sensitiveDataDetected = true;
          essential[key] = redactPII(value);
        } else {
          essential[key] = value;
        }
      } else {
        essential[key] = value;
      }
    }
  }

  return {
    essential,
    hashedIdentifiers,
    sensitiveDataDetected
  };
}

/**
 * Hash identifier with salt
 */
function hashIdentifier(identifier: string): string {
  const crypto = require('crypto');
  const salt = process.env.IDENTIFIER_SALT || 'kroolo-default-salt';
  return crypto
    .createHmac('sha256', salt)
    .update(identifier)
    .digest('hex');
}

/**
 * Data retention policy enforcement
 */
export interface RetentionPolicy {
  documentRetentionDays: number;
  auditLogRetentionDays: number;
  userDataRetentionDays: number;
  analysisRetentionDays: number;
}

export function getRetentionPolicy(orgId: string): RetentionPolicy {
  // Default retention policies - could be customized per organization
  return {
    documentRetentionDays: parseInt(process.env.DOCUMENT_RETENTION_DAYS || '2555'), // 7 years
    auditLogRetentionDays: parseInt(process.env.AUDIT_RETENTION_DAYS || '2555'), // 7 years (compliance)
    userDataRetentionDays: parseInt(process.env.USER_DATA_RETENTION_DAYS || '1095'), // 3 years
    analysisRetentionDays: parseInt(process.env.ANALYSIS_RETENTION_DAYS || '1825') // 5 years
  };
}

/**
 * Check if data should be purged based on retention policy
 */
export function shouldPurgeData(
  createdAt: Date,
  retentionDays: number,
  currentDate: Date = new Date()
): boolean {
  const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
  const dataAge = currentDate.getTime() - createdAt.getTime();
  return dataAge > retentionMs;
}

/**
 * Export safe data (for GDPR compliance)
 */
export function exportSafeData(data: any): any {
  return sanitizeLogData(data);
}
