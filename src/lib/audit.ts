import { connectToDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { sanitizeLogData } from './security/pii';
import crypto from 'crypto';

export interface AuditLogEntry {
  orgId: string;
  userId: string; // 'system' for system actions
  action: string;
  resourceType: string;
  resourceId: string;
  details: any;
  ipAddress: string;
  userAgent: string;
  timestamp?: Date;
  sessionId?: string;
  correlationId?: string;
}

export interface ImmutableAuditEntry extends AuditLogEntry {
  _id: ObjectId;
  timestamp: Date;
  checksum: string;
  sequenceNumber: number;
  previousChecksum?: string;
}

/**
 * Create immutable audit log entry
 * Implements append-only audit trail with cryptographic integrity
 */
export async function auditLog(entry: AuditLogEntry): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    // Sanitize sensitive data in details
    const sanitizedDetails = sanitizeLogData(entry.details);
    
    // Get the last audit entry for checksum chaining
    const lastEntry = await db.collection('audit_logs')
      .findOne({}, { sort: { sequenceNumber: -1 } });
    
    const sequenceNumber = (lastEntry?.sequenceNumber || 0) + 1;
    const timestamp = new Date();
    
    // Create the audit entry
    const auditEntry: Partial<ImmutableAuditEntry> = {
      _id: new ObjectId(),
      orgId: entry.orgId,
      userId: entry.userId,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      details: sanitizedDetails,
      ipAddress: entry.ipAddress,
      userAgent: entry.userAgent,
      timestamp,
      sequenceNumber,
      sessionId: entry.sessionId,
      correlationId: entry.correlationId || generateCorrelationId(),
      previousChecksum: lastEntry?.checksum
    };
    
    // Generate checksum for integrity verification
    auditEntry.checksum = generateAuditChecksum(auditEntry as ImmutableAuditEntry);
    
    // Insert the audit entry (append-only)
    const result = await db.collection('audit_logs').insertOne(auditEntry);
    
    // Create index on timestamp and orgId if not exists
    await db.collection('audit_logs').createIndex(
      { orgId: 1, timestamp: -1 },
      { background: true }
    );
    
    // Create index on action and resourceType
    await db.collection('audit_logs').createIndex(
      { action: 1, resourceType: 1, timestamp: -1 },
      { background: true }
    );
    
    // Store audit entry reference for compliance verification
    await storeAuditReference(auditEntry as ImmutableAuditEntry);
    
    return result.insertedId.toString();
    
  } catch (error) {
    console.error('Audit logging failed:', error);
    
    // Critical: Audit logging failure should be escalated
    await logAuditFailure(entry, error);
    
    // Don't throw - allow business operation to continue
    // but log the failure for investigation
    return 'audit-failed';
  }
}

/**
 * Generate cryptographic checksum for audit integrity
 */
function generateAuditChecksum(entry: ImmutableAuditEntry): string {
  const checksumData = {
    _id: entry._id.toString(),
    orgId: entry.orgId,
    userId: entry.userId,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    timestamp: entry.timestamp.toISOString(),
    sequenceNumber: entry.sequenceNumber,
    previousChecksum: entry.previousChecksum || null
  };
  
  const dataString = JSON.stringify(checksumData, Object.keys(checksumData).sort());
  
  return crypto
    .createHmac('sha256', process.env.AUDIT_INTEGRITY_KEY || 'default-audit-key')
    .update(dataString)
    .digest('hex');
}

/**
 * Verify audit log integrity
 */
export async function verifyAuditIntegrity(
  startDate?: Date,
  endDate?: Date,
  orgId?: string
): Promise<{
  isValid: boolean;
  totalEntries: number;
  verifiedEntries: number;
  invalidEntries: Array<{ entryId: string; error: string }>; 
  missingSequences: number[];
}> {
  try {
    const db = await connectToDatabase();
    
    // Build query filter
    const filter: any = {};
    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = startDate;
      if (endDate) filter.timestamp.$lte = endDate;
    }
    if (orgId) filter.orgId = orgId;
    
    // Get audit entries in sequence order
    const entries = await db.collection('audit_logs')
      .find(filter)
      .sort({ sequenceNumber: 1 })
      .toArray();
    
    const invalidEntries: Array<{ entryId: string; error: string }> = [];
    const missingSequences: number[] = [];
    let verifiedEntries = 0;
    let previousEntry: ImmutableAuditEntry | null = null;
    
    for (const entry of entries) {
      // Check sequence continuity
      if (previousEntry && entry.sequenceNumber !== previousEntry.sequenceNumber + 1) {
        for (let i = previousEntry.sequenceNumber + 1; i < entry.sequenceNumber; i++) {
          missingSequences.push(i);
        }
      }
      
      // Verify checksum
      const expectedChecksum = generateAuditChecksum(entry);
      if (entry.checksum !== expectedChecksum) {
        invalidEntries.push({
          entryId: entry._id.toString(),
          error: 'Checksum mismatch - potential tampering detected'
        });
      } else {
        verifiedEntries++;
      }
      
      // Verify previous checksum chain
      if (previousEntry && entry.previousChecksum !== previousEntry.checksum) {
        invalidEntries.push({
          entryId: entry._id.toString(),
          error: 'Previous checksum mismatch - chain integrity broken'
        });
      }
      
      previousEntry = entry;
    }
    
    return {
      isValid: invalidEntries.length === 0 && missingSequences.length === 0,
      totalEntries: entries.length,
      verifiedEntries,
      invalidEntries,
      missingSequences
    };
    
  } catch (error) {
    console.error('Audit integrity verification failed:', error);
    throw new Error('Failed to verify audit integrity');
  }
}

/**
 * Get audit logs with filtering and pagination
 */
export async function getAuditLogs(params: {
  orgId?: string;
  userId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
  includeDetails?: boolean;
}): Promise<{
  logs: ImmutableAuditEntry[];
  totalCount: number;
  hasMore: boolean;
}> {
  try {
    const db = await connectToDatabase();
    
    // Build query filter
    const filter: any = {};
    if (params.orgId) filter.orgId = params.orgId;
    if (params.userId) filter.userId = params.userId;
    if (params.action) filter.action = params.action;
    if (params.resourceType) filter.resourceType = params.resourceType;
    if (params.resourceId) filter.resourceId = params.resourceId;
    
    if (params.startDate || params.endDate) {
      filter.timestamp = {};
      if (params.startDate) filter.timestamp.$gte = params.startDate;
      if (params.endDate) filter.timestamp.$lte = params.endDate;
    }
    
    const limit = Math.min(params.limit || 100, 1000); // Max 1000 entries
    const offset = params.offset || 0;
    
    // Prepare projection - exclude details if not requested for performance
    const projection = params.includeDetails ? {} : { details: 0 };
    
    // Get logs with pagination
    const [logs, totalCount] = await Promise.all([
      db.collection('audit_logs')
        .find(filter, { projection })
        .sort({ timestamp: -1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
      
      db.collection('audit_logs').countDocuments(filter)
    ]);
    
    return {
      logs: logs as ImmutableAuditEntry[],
      totalCount,
      hasMore: offset + logs.length < totalCount
    };
    
  } catch (error) {
    console.error('Failed to retrieve audit logs:', error);
    throw new Error('Failed to retrieve audit logs');
  }
}

/**
 * Store audit reference for external compliance verification
 */
async function storeAuditReference(entry: ImmutableAuditEntry): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    // Store minimal reference for compliance verification
    const reference = {
      _id: new ObjectId(),
      auditId: entry._id,
      orgId: entry.orgId,
      timestamp: entry.timestamp,
      checksum: entry.checksum,
      sequenceNumber: entry.sequenceNumber,
      action: entry.action,
      resourceType: entry.resourceType,
      createdAt: new Date()
    };
    
    await db.collection('audit_references').insertOne(reference);
    
    // Create TTL index for audit references (longer retention than main logs)
    await db.collection('audit_references').createIndex(
      { createdAt: 1 },
      { 
        expireAfterSeconds: parseInt(process.env.AUDIT_REFERENCE_RETENTION_SECONDS || '315360000'), // 10 years
        background: true 
      }
    );
    
  } catch (error) {
    console.error('Failed to store audit reference:', error);
    // Don't throw - this is a secondary concern
  }
}

/**
 * Log audit system failures
 */
async function logAuditFailure(entry: AuditLogEntry, error: any): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    const failureRecord = {
      _id: new ObjectId(),
      timestamp: new Date(),
      originalEntry: sanitizeLogData(entry),
      error: error instanceof Error ? error.message : String(error),
      severity: 'critical',
      system: 'audit',
      resolved: false
    };
    
    await db.collection('system_failures').insertOne(failureRecord);
    
    // Also log to system console for immediate attention
    console.error('CRITICAL: Audit logging failure', {
      entryId: failureRecord._id.toString(),
      originalAction: entry.action,
      error: failureRecord.error
    });
    
  } catch (systemError) {
    // Last resort - log to console
    console.error('CRITICAL: Complete audit system failure', {
      originalError: error,
      systemError: systemError,
      originalEntry: entry
    });
  }
}

/**
 * Generate correlation ID for tracking related audit events
 */
function generateCorrelationId(): string {
  return `audit_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}

/**
 * Create audit trail for data access (for GDPR compliance)
 */
export async function auditDataAccess(params: {
  orgId: string;
  userId: string;
  dataType: 'document' | 'analysis' | 'user_data' | 'audit_log';
  resourceId: string;
  accessType: 'read' | 'export' | 'search' | 'download';
  ipAddress: string;
  userAgent: string;
  purpose?: string;
}): Promise<string> {
  return auditLog({
    orgId: params.orgId,
    userId: params.userId,
    action: `data.${params.accessType}`,
    resourceType: params.dataType,
    resourceId: params.resourceId,
    details: {
      accessType: params.accessType,
      purpose: params.purpose,
      gdprCompliant: true
    },
    ipAddress: params.ipAddress,
    userAgent: params.userAgent
  });
}

/**
 * Bulk audit logging for batch operations
 */
export async function auditBulkOperation(params: {
  orgId: string;
  userId: string;
  operation: string;
  resourceType: string;
  resourceIds: string[];
  details: Record<string, any>;
  ipAddress: string;
  userAgent: string;
}): Promise<string[]> {
  const correlationId = generateCorrelationId();
  
  const auditPromises = params.resourceIds.map(resourceId =>
    auditLog({
      orgId: params.orgId,
      userId: params.userId,
      action: params.operation,
      resourceType: params.resourceType,
      resourceId: resourceId,
      details: params.details,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      correlationId: correlationId
    })
  );
  
  return Promise.all(auditPromises);
}

/**
 * Export audit logs for compliance (GDPR, SOX, etc.)
 */
export async function exportAuditLogs(params: {
  orgId: string;
  startDate: Date;
  endDate: Date;
  format: 'json' | 'csv';
  includeIntegrityCheck?: boolean;
}): Promise<{
  data: string;
  checksum: string;
  exportedAt: Date;
  entryCount: number;
}> {
  try {
    const { logs } = await getAuditLogs({
      orgId: params.orgId,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: 100000, // Large limit for export
      includeDetails: true
    });
    
    let exportData: string;
    
    if (params.format === 'csv') {
      // Convert to CSV format
      const csvHeaders = [
        'timestamp', 'userId', 'action', 'resourceType', 'resourceId',
        'ipAddress', 'userAgent', 'sequenceNumber', 'checksum'
      ];
      
      const csvRows = logs.map(log => [
        log.timestamp.toISOString(),
        log.userId,
        log.action,
        log.resourceType,
        log.resourceId,
        log.ipAddress,
        log.userAgent,
        log.sequenceNumber.toString(),
        log.checksum
      ]);
      
      exportData = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(field => `"${field}"`).join(','))
      ].join('\n');
      
    } else {
      // JSON format
      exportData = JSON.stringify({
        exportMetadata: {
          orgId: params.orgId,
          startDate: params.startDate.toISOString(),
          endDate: params.endDate.toISOString(),
          exportedAt: new Date().toISOString(),
          entryCount: logs.length
        },
        auditLogs: logs
      }, null, 2);
    }
    
    // Generate checksum for export integrity
    const exportChecksum = crypto
      .createHash('sha256')
      .update(exportData)
      .digest('hex');
    
    // Perform integrity check if requested
    if (params.includeIntegrityCheck) {
      const integrityCheck = await verifyAuditIntegrity(
        params.startDate,
        params.endDate,
        params.orgId
      );
      
      if (!integrityCheck.isValid) {
        throw new Error(`Audit integrity check failed: ${integrityCheck.invalidEntries.length} invalid entries`);
      }
    }
    
    return {
      data: exportData,
      checksum: exportChecksum,
      exportedAt: new Date(),
      entryCount: logs.length
    };
    
  } catch (error) {
    console.error('Audit export failed:', error);
    throw new Error('Failed to export audit logs');
  }
}
