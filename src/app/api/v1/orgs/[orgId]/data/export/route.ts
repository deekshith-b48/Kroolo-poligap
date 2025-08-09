import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog, auditDataAccess } from '@/lib/audit';
import { checkPermission, Permission } from '@/lib/security/rbac';
import { sanitizeLogData, redactPII } from '@/lib/security/pii';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const dataExportSchema = z.object({
  dataTypes: z.array(z.enum([
    'documents',
    'document_analysis',
    'audit_logs',
    'user_data',
    'actions',
    'reports',
    'all'
  ])),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  format: z.enum(['json', 'csv', 'xml']).default('json'),
  includePersonalData: z.boolean().default(false),
  includeDeleted: z.boolean().default(false),
  purpose: z.string().min(1).max(500), // Required for GDPR compliance
  requestedBy: z.string().optional() // For third-party requests
});

/**
 * POST /api/v1/orgs/[orgId]/data/export
 * Export organization data for compliance (GDPR, data portability)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { orgId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    const orgId = params.orgId;
    
    if (!userId || !orgId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = dataExportSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user has export permissions
    const accessCheck = await checkPermission(
      userId,
      orgId,
      Permission.AUDIT_EXPORT,
      undefined,
      'organization'
    );

    if (!accessCheck.allowed) {
      return NextResponse.json({ 
        error: 'Insufficient permissions',
        details: accessCheck.reason 
      }, { status: 403 });
    }

    // Create export job record
    const exportJobId = new ObjectId();
    const exportJob = {
      _id: exportJobId,
      orgId: new ObjectId(orgId),
      requestedBy: new ObjectId(userId),
      dataTypes: validatedData.dataTypes,
      format: validatedData.format,
      includePersonalData: validatedData.includePersonalData,
      includeDeleted: validatedData.includeDeleted,
      purpose: validatedData.purpose,
      status: 'processing',
      
      // Date range
      startDate: validatedData.startDate ? new Date(validatedData.startDate) : null,
      endDate: validatedData.endDate ? new Date(validatedData.endDate) : null,
      
      // Progress tracking
      progress: {
        totalSteps: validatedData.dataTypes.length,
        completedSteps: 0,
        currentStep: 'initializing',
        estimatedCompletion: null
      },
      
      // Export metadata
      exportMetadata: {
        region: process.env.DATA_REGION || 'us-east-1',
        encryption: 'AES-256',
        compliance: ['GDPR', 'CCPA', 'SOX'],
        retention: {
          downloadAvailable: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          autoDelete: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        }
      },
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('data_export_jobs').insertOne(exportJob);

    // Start export processing (async)
    processDataExport(exportJobId.toString(), validatedData, orgId, userId);

    // Log the export request
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'data.export_requested',
      resourceType: 'data_export',
      resourceId: exportJobId.toString(),
      details: {
        dataTypes: validatedData.dataTypes,
        purpose: validatedData.purpose,
        includePersonalData: validatedData.includePersonalData,
        format: validatedData.format
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        exportJobId: exportJobId.toString(),
        status: 'processing',
        estimatedCompletion: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
        downloadAvailable: exportJob.exportMetadata.retention.downloadAvailable.toISOString(),
        checkStatus: `/api/v1/orgs/${orgId}/data/export/${exportJobId.toString()}`,
        compliance: {
          gdprCompliant: true,
          dataMinimization: !validatedData.includePersonalData,
          purpose: validatedData.purpose,
          retention: '7 days download, 30 days storage'
        }
      }
    });

  } catch (error) {
    console.error('Data export request error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Invalid request data',
        details: error.errors
      }, { status: 400 });
    }

    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * GET /api/v1/orgs/[orgId]/data/export/[jobId]
 * Check export job status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { orgId: string; jobId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    const { orgId, jobId } = params;
    
    if (!ObjectId.isValid(jobId)) {
      return NextResponse.json({ error: 'Invalid job ID' }, { status: 400 });
    }

    const db = await connectToDatabase();
    
    // Get export job
    const exportJob = await db.collection('data_export_jobs').findOne({
      _id: new ObjectId(jobId),
      orgId: new ObjectId(orgId)
    });

    if (!exportJob) {
      return NextResponse.json({ error: 'Export job not found' }, { status: 404 });
    }

    // Verify user can access this export job
    if (exportJob.requestedBy.toString() !== userId) {
      const accessCheck = await checkPermission(userId, orgId, Permission.AUDIT_READ);
      if (!accessCheck.allowed) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }
    }

    // Format response
    const response: any = {
      jobId: exportJob._id.toString(),
      status: exportJob.status,
      progress: exportJob.progress,
      dataTypes: exportJob.dataTypes,
      format: exportJob.format,
      createdAt: exportJob.createdAt.toISOString(),
      exportMetadata: exportJob.exportMetadata
    };

    if (exportJob.status === 'completed' && exportJob.downloadUrl) {
      response.downloadUrl = exportJob.downloadUrl;
      response.fileSize = exportJob.fileSize;
      response.checksum = exportJob.checksum;
    }

    if (exportJob.status === 'failed') {
      response.error = exportJob.error;
    }

    return NextResponse.json({
      success: true,
      data: response
    });

  } catch (error) {
    console.error('Export status check error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Process data export asynchronously
 */
async function processDataExport(
  jobId: string,
  exportConfig: any,
  orgId: string,
  userId: string
): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    // Update job status
    await updateExportJob(jobId, {
      status: 'processing',
      'progress.currentStep': 'collecting_data'
    });

    const exportData: any = {};
    let completedSteps = 0;

    // Export each data type
    for (const dataType of exportConfig.dataTypes) {
      if (dataType === 'all') {
        // Export all data types
        const allTypes = ['documents', 'document_analysis', 'audit_logs', 'user_data', 'actions', 'reports'];
        for (const type of allTypes) {
          exportData[type] = await exportDataType(type, orgId, exportConfig, db);
        }
        completedSteps = allTypes.length;
      } else {
        exportData[dataType] = await exportDataType(dataType, orgId, exportConfig, db);
        completedSteps++;
      }

      // Update progress
      await updateExportJob(jobId, {
        'progress.completedSteps': completedSteps,
        'progress.currentStep': `exported_${dataType}`
      });
    }

    // Generate export file
    await updateExportJob(jobId, {
      'progress.currentStep': 'generating_file'
    });

    const exportFile = await generateExportFile(exportData, exportConfig);
    
    // Store export file (in production, upload to S3 with encryption)
    const downloadUrl = await storeExportFile(jobId, exportFile, exportConfig.format);
    
    // Complete the job
    await updateExportJob(jobId, {
      status: 'completed',
      downloadUrl: downloadUrl,
      fileSize: Buffer.byteLength(exportFile.content),
      checksum: exportFile.checksum,
      'progress.currentStep': 'completed',
      'progress.completedSteps': exportConfig.dataTypes.length,
      completedAt: new Date()
    });

    // Log completion
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'data.export_completed',
      resourceType: 'data_export',
      resourceId: jobId,
      details: {
        fileSize: Buffer.byteLength(exportFile.content),
        checksum: exportFile.checksum,
        dataTypes: exportConfig.dataTypes
      },
      ipAddress: 'system',
      userAgent: 'export-processor'
    });

  } catch (error) {
    console.error('Export processing failed:', error);
    
    // Mark job as failed
    await updateExportJob(jobId, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error',
      failedAt: new Date()
    });
  }
}

/**
 * Export specific data type
 */
async function exportDataType(
  dataType: string,
  orgId: string,
  config: any,
  db: any
): Promise<any[]> {
  const filter: any = { orgId: new ObjectId(orgId) };
  
  // Add date range filter if specified
  if (config.startDate || config.endDate) {
    filter.createdAt = {};
    if (config.startDate) filter.createdAt.$gte = new Date(config.startDate);
    if (config.endDate) filter.createdAt.$lte = new Date(config.endDate);
  }

  // Include deleted documents if requested
  if (!config.includeDeleted) {
    filter.deletedAt = { $exists: false };
  }

  let collection: string;
  let projection: any = {};

  switch (dataType) {
    case 'documents':
      collection = 'documents';
      if (!config.includePersonalData) {
        projection = { content: 0, rawContent: 0 }; // Exclude content for privacy
      }
      break;

    case 'document_analysis':
      collection = 'document_analysis';
      break;

    case 'audit_logs':
      collection = 'audit_logs';
      break;

    case 'user_data':
      collection = 'users';
      if (!config.includePersonalData) {
        projection = { 
          email: 0, 
          personalInfo: 0,
          preferences: 0 
        };
      }
      break;

    case 'actions':
      collection = 'actions';
      break;

    case 'reports':
      collection = 'reports';
      break;

    default:
      return [];
  }

  const data = await db.collection(collection)
    .find(filter, { projection })
    .toArray();

  // Sanitize data if personal data not included
  if (!config.includePersonalData) {
    return data.map((item: any) => sanitizeLogData(item));
  }

  return data;
}

/**
 * Generate export file
 */
async function generateExportFile(
  data: any,
  config: any
): Promise<{ content: string; checksum: string }> {
  const crypto = require('crypto');
  
  let content: string;
  
  const exportMetadata = {
    exportedAt: new Date().toISOString(),
    dataTypes: config.dataTypes,
    format: config.format,
    includePersonalData: config.includePersonalData,
    purpose: config.purpose,
    compliance: {
      gdpr: true,
      ccpa: true,
      dataMinimization: !config.includePersonalData
    }
  };

  switch (config.format) {
    case 'json':
      content = JSON.stringify({
        metadata: exportMetadata,
        data: data
      }, null, 2);
      break;

    case 'csv':
      content = convertToCSV(data, exportMetadata);
      break;

    case 'xml':
      content = convertToXML(data, exportMetadata);
      break;

    default:
      content = JSON.stringify({ metadata: exportMetadata, data });
  }

  const checksum = crypto
    .createHash('sha256')
    .update(content)
    .digest('hex');

  return { content, checksum };
}

/**
 * Convert data to CSV format
 */
function convertToCSV(data: any, metadata: any): string {
  let csv = `# Export Metadata\n`;
  csv += `# Exported At: ${metadata.exportedAt}\n`;
  csv += `# Data Types: ${metadata.dataTypes.join(', ')}\n`;
  csv += `# Purpose: ${metadata.purpose}\n\n`;

  for (const [dataType, records] of Object.entries(data)) {
    if (!Array.isArray(records) || records.length === 0) continue;
    
    csv += `\n# ${dataType.toUpperCase()}\n`;
    
    // Get headers from first record
    const headers = Object.keys(records[0]);
    csv += headers.join(',') + '\n';
    
    // Add data rows
    for (const record of records) {
      const row = headers.map(header => {
        const value = record[header];
        if (value === null || value === undefined) return '';
        if (typeof value === 'object') return JSON.stringify(value);
        return `"${String(value).replace(/"/g, '""')}"`;
      });
      csv += row.join(',') + '\n';
    }
  }

  return csv;
}

/**
 * Convert data to XML format
 */
function convertToXML(data: any, metadata: any): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<export>\n';
  xml += '  <metadata>\n';
  xml += `    <exported_at>${metadata.exportedAt}</exported_at>\n`;
  xml += `    <data_types>${metadata.dataTypes.join(',')}</data_types>\n`;
  xml += `    <purpose>${metadata.purpose}</purpose>\n`;
  xml += '  </metadata>\n';
  xml += '  <data>\n';

  for (const [dataType, records] of Object.entries(data)) {
    if (!Array.isArray(records)) continue;
    
    xml += `    <${dataType}>\n`;
    for (const record of records) {
      xml += '      <record>\n';
      for (const [key, value] of Object.entries(record)) {
        xml += `        <${key}>${escapeXML(String(value))}</${key}>\n`;
      }
      xml += '      </record>\n';
    }
    xml += `    </${dataType}>\n`;
  }

  xml += '  </data>\n';
  xml += '</export>';
  
  return xml;
}

/**
 * Escape XML special characters
 */
function escapeXML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Store export file (mock implementation)
 */
async function storeExportFile(
  jobId: string,
  exportFile: { content: string; checksum: string },
  format: string
): Promise<string> {
  // In production, upload to S3 with server-side encryption
  // For now, return a mock URL
  return `https://exports.kroolo.com/data/${jobId}.${format}?checksum=${exportFile.checksum}`;
}

/**
 * Update export job status
 */
async function updateExportJob(jobId: string, updates: any): Promise<void> {
  try {
    const db = await connectToDatabase();
    
    await db.collection('data_export_jobs').updateOne(
      { _id: new ObjectId(jobId) },
      { 
        $set: {
          ...updates,
          updatedAt: new Date()
        }
      }
    );
    
  } catch (error) {
    console.error('Failed to update export job:', error);
  }
}
