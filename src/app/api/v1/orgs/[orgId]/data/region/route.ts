import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { checkPermission, Permission } from '@/lib/security/rbac';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const dataRegionSchema = z.object({
  primaryRegion: z.enum([
    'us-east-1',    // US East (N. Virginia)
    'us-west-2',    // US West (Oregon)
    'eu-west-1',    // Europe (Ireland)
    'eu-central-1', // Europe (Frankfurt)
    'ap-southeast-1', // Asia Pacific (Singapore)
    'ap-northeast-1', // Asia Pacific (Tokyo)
    'ca-central-1', // Canada (Central)
    'ap-southeast-2', // Asia Pacific (Sydney)
    'eu-west-2',    // Europe (London)
    'sa-east-1'     // South America (São Paulo)
  ]),
  backupRegion: z.enum([
    'us-east-1',
    'us-west-2',
    'eu-west-1',
    'eu-central-1',
    'ap-southeast-1',
    'ap-northeast-1',
    'ca-central-1',
    'ap-southeast-2',
    'eu-west-2',
    'sa-east-1',
    'none'
  ]).optional(),
  dataClassification: z.enum([
    'public',
    'internal',
    'confidential',
    'restricted'
  ]).default('internal'),
  complianceRequirements: z.array(z.enum([
    'GDPR',
    'CCPA',
    'HIPAA',
    'SOX',
    'PCI_DSS',
    'SOC2',
    'ISO27001',
    'FedRAMP'
  ])).default([]),
  dataResidencyRestrictions: z.object({
    allowCrossBorderTransfer: z.boolean().default(true),
    restrictedCountries: z.array(z.string()).default([]),
    requireLocalStorage: z.boolean().default(false),
    maxDataRetentionDays: z.number().min(1).max(3650).optional()
  }).optional(),
  encryptionRequirements: z.object({
    encryptionAtRest: z.boolean().default(true),
    encryptionInTransit: z.boolean().default(true),
    keyManagement: z.enum(['aws_kms', 'azure_key_vault', 'google_kms', 'hashicorp_vault']).default('aws_kms'),
    customerManagedKeys: z.boolean().default(false)
  }).optional()
});

/**
 * POST /api/v1/orgs/[orgId]/data/region
 * Configure data region and residency preferences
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
    const validatedData = dataRegionSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user has organization management permissions
    const accessCheck = await checkPermission(
      userId,
      orgId,
      Permission.ORG_MANAGE,
      undefined,
      'organization'
    );

    if (!accessCheck.allowed) {
      return NextResponse.json({ 
        error: 'Insufficient permissions - admin access required',
        details: accessCheck.reason 
      }, { status: 403 });
    }

    // Validate region compatibility
    const regionValidation = validateRegionConfiguration(validatedData);
    if (!regionValidation.isValid) {
      return NextResponse.json({
        error: 'Invalid region configuration',
        details: regionValidation.errors
      }, { status: 400 });
    }

    // Get current configuration for change tracking
    const currentConfig = await db.collection('organization_data_regions').findOne({
      orgId: new ObjectId(orgId)
    });

    // Create new region configuration
    const regionConfig = {
      orgId: new ObjectId(orgId),
      primaryRegion: validatedData.primaryRegion,
      backupRegion: validatedData.backupRegion || null,
      dataClassification: validatedData.dataClassification,
      complianceRequirements: validatedData.complianceRequirements,
      dataResidencyRestrictions: validatedData.dataResidencyRestrictions || {
        allowCrossBorderTransfer: true,
        restrictedCountries: [],
        requireLocalStorage: false
      },
      encryptionRequirements: validatedData.encryptionRequirements || {
        encryptionAtRest: true,
        encryptionInTransit: true,
        keyManagement: 'aws_kms',
        customerManagedKeys: false
      },
      
      // Region metadata
      regionMetadata: getRegionMetadata(validatedData.primaryRegion),
      
      // Migration status if changing regions
      migrationStatus: currentConfig && currentConfig.primaryRegion !== validatedData.primaryRegion ? {
        status: 'pending',
        fromRegion: currentConfig.primaryRegion,
        toRegion: validatedData.primaryRegion,
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
        estimatedDuration: '4-6 hours',
        dataSize: null,
        migrationJobId: null
      } : null,
      
      updatedBy: new ObjectId(userId),
      updatedAt: new Date(),
      createdAt: currentConfig?.createdAt || new Date()
    };

    // Upsert region configuration
    await db.collection('organization_data_regions').replaceOne(
      { orgId: new ObjectId(orgId) },
      regionConfig,
      { upsert: true }
    );

    // Create compliance documentation
    await createComplianceDocumentation(orgId, regionConfig, db);

    // Schedule data migration if region changed
    let migrationJobId = null;
    if (regionConfig.migrationStatus) {
      migrationJobId = await scheduleDataMigration(orgId, regionConfig, userId);
    }

    // Log the configuration change
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'data_region.configured',
      resourceType: 'data_region',
      resourceId: orgId,
      details: {
        primaryRegion: validatedData.primaryRegion,
        backupRegion: validatedData.backupRegion,
        complianceRequirements: validatedData.complianceRequirements,
        previousRegion: currentConfig?.primaryRegion,
        migrationRequired: !!regionConfig.migrationStatus
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        orgId: orgId,
        primaryRegion: validatedData.primaryRegion,
        backupRegion: validatedData.backupRegion,
        regionMetadata: regionConfig.regionMetadata,
        complianceRequirements: validatedData.complianceRequirements,
        migrationStatus: regionConfig.migrationStatus,
        migrationJobId: migrationJobId,
        effectiveDate: regionConfig.migrationStatus ? 
          regionConfig.migrationStatus.scheduledAt.toISOString() : 
          new Date().toISOString(),
        compliance: {
          gdprCompliant: validatedData.complianceRequirements.includes('GDPR'),
          dataResidency: regionConfig.regionMetadata.country,
          encryptionStandard: 'AES-256',
          keyManagement: regionConfig.encryptionRequirements.keyManagement
        }
      }
    });

  } catch (error) {
    console.error('Data region configuration error:', error);
    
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
 * GET /api/v1/orgs/[orgId]/data/region
 * Get current data region configuration
 */
export async function GET(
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

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const accessCheck = await checkPermission(userId, orgId, Permission.ORG_READ);
    if (!accessCheck.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get region configuration
    const regionConfig = await db.collection('organization_data_regions').findOne({
      orgId: new ObjectId(orgId)
    });

    if (!regionConfig) {
      // Return default configuration
      return NextResponse.json({
        success: true,
        data: {
          orgId: orgId,
          primaryRegion: process.env.DEFAULT_DATA_REGION || 'us-east-1',
          backupRegion: null,
          regionMetadata: getRegionMetadata(process.env.DEFAULT_DATA_REGION || 'us-east-1'),
          complianceRequirements: [],
          dataResidencyRestrictions: {
            allowCrossBorderTransfer: true,
            restrictedCountries: [],
            requireLocalStorage: false
          },
          encryptionRequirements: {
            encryptionAtRest: true,
            encryptionInTransit: true,
            keyManagement: 'aws_kms',
            customerManagedKeys: false
          },
          isDefault: true
        }
      });
    }

    // Get current data usage statistics
    const dataStats = await getDataUsageStats(orgId, db);

    return NextResponse.json({
      success: true,
      data: {
        orgId: orgId,
        primaryRegion: regionConfig.primaryRegion,
        backupRegion: regionConfig.backupRegion,
        regionMetadata: regionConfig.regionMetadata,
        complianceRequirements: regionConfig.complianceRequirements,
        dataResidencyRestrictions: regionConfig.dataResidencyRestrictions,
        encryptionRequirements: regionConfig.encryptionRequirements,
        migrationStatus: regionConfig.migrationStatus,
        dataStats: dataStats,
        updatedAt: regionConfig.updatedAt.toISOString(),
        isDefault: false
      }
    });

  } catch (error) {
    console.error('Data region retrieval error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Validate region configuration
 */
function validateRegionConfiguration(config: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check primary and backup region are different
  if (config.backupRegion && config.primaryRegion === config.backupRegion) {
    errors.push('Primary and backup regions must be different');
  }

  // Check GDPR compliance for EU regions
  const euRegions = ['eu-west-1', 'eu-central-1', 'eu-west-2'];
  if (euRegions.includes(config.primaryRegion) && !config.complianceRequirements.includes('GDPR')) {
    errors.push('GDPR compliance is required for EU regions');
  }

  // Check data residency restrictions
  if (config.dataResidencyRestrictions?.requireLocalStorage && !config.backupRegion) {
    errors.push('Backup region required when local storage is mandated');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Get region metadata
 */
function getRegionMetadata(region: string): any {
  const regionData: Record<string, any> = {
    'us-east-1': {
      name: 'US East (N. Virginia)',
      country: 'United States',
      continent: 'North America',
      complianceFrameworks: ['SOX', 'HIPAA', 'SOC2'],
      gdprCompliant: false,
      timezone: 'America/New_York'
    },
    'us-west-2': {
      name: 'US West (Oregon)',
      country: 'United States',
      continent: 'North America',
      complianceFrameworks: ['SOX', 'HIPAA', 'SOC2'],
      gdprCompliant: false,
      timezone: 'America/Los_Angeles'
    },
    'eu-west-1': {
      name: 'Europe (Ireland)',
      country: 'Ireland',
      continent: 'Europe',
      complianceFrameworks: ['GDPR', 'SOC2', 'ISO27001'],
      gdprCompliant: true,
      timezone: 'Europe/Dublin'
    },
    'eu-central-1': {
      name: 'Europe (Frankfurt)',
      country: 'Germany',
      continent: 'Europe',
      complianceFrameworks: ['GDPR', 'SOC2', 'ISO27001'],
      gdprCompliant: true,
      timezone: 'Europe/Berlin'
    },
    'ap-southeast-1': {
      name: 'Asia Pacific (Singapore)',
      country: 'Singapore',
      continent: 'Asia',
      complianceFrameworks: ['SOC2', 'ISO27001'],
      gdprCompliant: false,
      timezone: 'Asia/Singapore'
    },
    'ap-northeast-1': {
      name: 'Asia Pacific (Tokyo)',
      country: 'Japan',
      continent: 'Asia',
      complianceFrameworks: ['SOC2', 'ISO27001'],
      gdprCompliant: false,
      timezone: 'Asia/Tokyo'
    }
  };

  return regionData[region] || {
    name: region,
    country: 'Unknown',
    continent: 'Unknown',
    complianceFrameworks: [],
    gdprCompliant: false,
    timezone: 'UTC'
  };
}

/**
 * Create compliance documentation
 */
async function createComplianceDocumentation(
  orgId: string,
  regionConfig: any,
  db: any
): Promise<void> {
  try {
    const complianceDoc = {
      _id: new ObjectId(),
      orgId: new ObjectId(orgId),
      type: 'data_residency_compliance',
      title: 'Data Residency and Compliance Configuration',
      content: {
        primaryRegion: regionConfig.primaryRegion,
        regionMetadata: regionConfig.regionMetadata,
        complianceRequirements: regionConfig.complianceRequirements,
        dataClassification: regionConfig.dataClassification,
        encryptionStandards: regionConfig.encryptionRequirements,
        lastUpdated: new Date().toISOString(),
        certifications: generateComplianceCertifications(regionConfig)
      },
      version: 1,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('compliance_documentation').replaceOne(
      { 
        orgId: new ObjectId(orgId),
        type: 'data_residency_compliance'
      },
      complianceDoc,
      { upsert: true }
    );

  } catch (error) {
    console.error('Failed to create compliance documentation:', error);
  }
}

/**
 * Generate compliance certifications
 */
function generateComplianceCertifications(regionConfig: any): any[] {
  const certifications = [];

  if (regionConfig.complianceRequirements.includes('GDPR')) {
    certifications.push({
      framework: 'GDPR',
      status: 'compliant',
      requirements: [
        'Data residency in EU region',
        'Encryption at rest and in transit',
        'Data subject rights implementation',
        'Audit logging enabled'
      ],
      validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
    });
  }

  if (regionConfig.complianceRequirements.includes('SOX')) {
    certifications.push({
      framework: 'SOX',
      status: 'compliant',
      requirements: [
        'Immutable audit trails',
        'Access controls and segregation of duties',
        'Data retention policies',
        'Change management controls'
      ],
      validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
    });
  }

  return certifications;
}

/**
 * Get data usage statistics
 */
async function getDataUsageStats(orgId: string, db: any): Promise<any> {
  try {
    const [documentsCount, analysisCount, actionsCount] = await Promise.all([
      db.collection('documents').countDocuments({ orgId: new ObjectId(orgId) }),
      db.collection('document_analysis').countDocuments({ orgId: new ObjectId(orgId) }),
      db.collection('actions').countDocuments({ orgId: new ObjectId(orgId) })
    ]);

    // Estimate data size (simplified calculation)
    const estimatedDataSize = {
      documents: documentsCount * 0.5, // MB per document average
      analysis: analysisCount * 0.1,   // MB per analysis average
      metadata: (documentsCount + analysisCount + actionsCount) * 0.01, // MB per record
      total: documentsCount * 0.5 + analysisCount * 0.1 + (documentsCount + analysisCount + actionsCount) * 0.01
    };

    return {
      recordCounts: {
        documents: documentsCount,
        analysis: analysisCount,
        actions: actionsCount,
        total: documentsCount + analysisCount + actionsCount
      },
      estimatedSizeMB: estimatedDataSize,
      lastCalculated: new Date().toISOString()
    };

  } catch (error) {
    console.error('Failed to get data usage stats:', error);
    return {
      recordCounts: { documents: 0, analysis: 0, actions: 0, total: 0 },
      estimatedSizeMB: { documents: 0, analysis: 0, metadata: 0, total: 0 },
      lastCalculated: new Date().toISOString()
    };
  }
}

/**
 * Schedule data migration to new region
 */
async function scheduleDataMigration(
  orgId: string,
  regionConfig: any,
  userId: string
): Promise<string> {
  try {
    const db = await connectToDatabase();
    
    const migrationJobId = new ObjectId();
    const migrationJob = {
      _id: migrationJobId,
      orgId: new ObjectId(orgId),
      type: 'region_migration',
      fromRegion: regionConfig.migrationStatus.fromRegion,
      toRegion: regionConfig.migrationStatus.toRegion,
      scheduledAt: regionConfig.migrationStatus.scheduledAt,
      status: 'scheduled',
      requestedBy: new ObjectId(userId),
      
      migrationPlan: {
        phases: [
          'data_validation',
          'backup_creation',
          'data_transfer',
          'integrity_verification',
          'dns_cutover',
          'cleanup'
        ],
        estimatedDuration: '4-6 hours',
        maintenanceWindow: true
      },
      
      createdAt: new Date()
    };

    await db.collection('data_migration_jobs').insertOne(migrationJob);
    
    return migrationJobId.toString();

  } catch (error) {
    console.error('Failed to schedule data migration:', error);
    throw new Error('Failed to schedule migration');
  }
}
