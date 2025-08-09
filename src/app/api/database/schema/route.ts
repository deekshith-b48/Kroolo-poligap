import { NextRequest, NextResponse } from 'next/server';

/**
 * Database Schema Management API
 * GET /api/database/schema
 * POST /api/database/migrate
 * POST /api/database/seed
 * 
 * Manages database schemas for MongoDB and AstraDB
 */

interface SchemaInfo {
  database: 'mongodb' | 'astradb';
  collections?: string[];
  tables?: string[];
  indexes?: Record<string, string[]>;
  relationships?: Record<string, string[]>;
}

interface MigrationRequest {
  database: 'mongodb' | 'astradb';
  version: string;
  operations: Array<{
    type: 'create' | 'alter' | 'drop' | 'index';
    target: string;
    schema?: any;
  }>;
}

// MongoDB Schema Definitions
const mongoSchemas = {
  users: {
    _id: 'ObjectId',
    email: 'String (unique, required)',
    name: 'String (required)',
    avatar: 'String',
    provider: 'String (enum: google, github, microsoft, email)',
    organizationId: 'ObjectId (ref: organizations)',
    role: 'String (enum: admin, user, viewer)',
    permissions: 'Array[String]',
    settings: {
      notifications: 'Boolean',
      theme: 'String',
      language: 'String'
    },
    lastLogin: 'Date',
    createdAt: 'Date',
    updatedAt: 'Date'
  },
  
  organizations: {
    _id: 'ObjectId',
    name: 'String (required)',
    slug: 'String (unique)',
    domain: 'String',
    settings: {
      complianceFrameworks: 'Array[String]',
      autoScanEnabled: 'Boolean',
      scanFrequency: 'String',
      notificationPreferences: 'Object'
    },
    platformConnections: 'Array[ObjectId] (ref: platform_connections)',
    subscription: {
      plan: 'String',
      status: 'String',
      expiresAt: 'Date'
    },
    createdAt: 'Date',
    updatedAt: 'Date'
  },
  
  platform_connections: {
    _id: 'ObjectId',
    organizationId: 'ObjectId (ref: organizations)',
    platform: 'String (enum: github, notion, slack, confluence, sharepoint, google-drive)',
    status: 'String (enum: connected, disconnected, error)',
    credentials: {
      encryptedToken: 'String',
      refreshToken: 'String',
      expiresAt: 'Date'
    },
    config: {
      webhooksEnabled: 'Boolean',
      autoScanEnabled: 'Boolean',
      scanFrequency: 'String',
      includePaths: 'Array[String]',
      excludePaths: 'Array[String]'
    },
    lastSync: 'Date',
    health: 'String (enum: healthy, warning, error)',
    createdAt: 'Date',
    updatedAt: 'Date'
  },
  
  analyses: {
    _id: 'ObjectId',
    organizationId: 'ObjectId (ref: organizations)',
    userId: 'ObjectId (ref: users)',
    analysisId: 'String (unique)',
    type: 'String (enum: comprehensive, quick, targeted)',
    status: 'String (enum: initiated, running, completed, failed)',
    platforms: 'Array[String]',
    frameworks: 'Array[String]',
    progress: 'Number',
    results: {
      complianceScore: 'Number',
      riskLevel: 'String',
      findings: 'Array[Object]',
      recommendations: 'Array[Object]'
    },
    estimatedDuration: 'Number',
    actualDuration: 'Number',
    createdAt: 'Date',
    completedAt: 'Date'
  },
  
  action_items: {
    _id: 'ObjectId',
    organizationId: 'ObjectId (ref: organizations)',
    analysisId: 'ObjectId (ref: analyses)',
    title: 'String (required)',
    description: 'String',
    priority: 'String (enum: critical, high, medium, low)',
    status: 'String (enum: open, in_progress, completed, dismissed)',
    assignedTo: 'ObjectId (ref: users)',
    platform: 'String',
    framework: 'String',
    dueDate: 'Date',
    completedAt: 'Date',
    createdAt: 'Date',
    updatedAt: 'Date'
  }
};

// AstraDB Schema Definitions (for vector/document storage)
const astraSchemas = {
  policy_documents: {
    document_id: 'text PRIMARY KEY',
    organization_id: 'text',
    platform: 'text',
    document_type: 'text',
    title: 'text',
    content: 'text',
    metadata: 'map<text, text>',
    embedding: 'vector<float, 1536>',
    created_at: 'timestamp',
    updated_at: 'timestamp'
  },
  
  compliance_rules: {
    rule_id: 'text PRIMARY KEY',
    framework: 'text',
    category: 'text',
    title: 'text',
    description: 'text',
    requirements: 'list<text>',
    severity: 'text',
    embedding: 'vector<float, 1536>',
    created_at: 'timestamp'
  },
  
  analysis_results: {
    result_id: 'text PRIMARY KEY',
    analysis_id: 'text',
    document_id: 'text',
    rule_id: 'text',
    match_score: 'float',
    risk_level: 'text',
    findings: 'list<text>',
    recommendations: 'list<text>',
    created_at: 'timestamp'
  }
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const database = searchParams.get('database');
    const detail = searchParams.get('detail') === 'true';

    if (database && !['mongodb', 'astradb'].includes(database)) {
      return NextResponse.json(
        { success: false, error: 'Invalid database type' },
        { status: 400 }
      );
    }

    let schemaInfo: SchemaInfo[] = [];

    if (!database || database === 'mongodb') {
      const mongoInfo: SchemaInfo = {
        database: 'mongodb',
        collections: Object.keys(mongoSchemas),
        indexes: {
          users: ['email', 'organizationId', 'provider'],
          organizations: ['slug', 'domain'],
          platform_connections: ['organizationId', 'platform', 'status'],
          analyses: ['organizationId', 'analysisId', 'status'],
          action_items: ['organizationId', 'analysisId', 'assignedTo', 'status']
        },
        relationships: {
          users: ['organizationId -> organizations._id'],
          platform_connections: ['organizationId -> organizations._id'],
          analyses: ['organizationId -> organizations._id', 'userId -> users._id'],
          action_items: ['organizationId -> organizations._id', 'analysisId -> analyses._id', 'assignedTo -> users._id']
        }
      };

      if (detail) {
        (mongoInfo as any).schemas = mongoSchemas;
      }

      schemaInfo.push(mongoInfo);
    }

    if (!database || database === 'astradb') {
      const astraInfo: SchemaInfo = {
        database: 'astradb',
        tables: Object.keys(astraSchemas),
        indexes: {
          policy_documents: ['organization_id', 'platform', 'document_type'],
          compliance_rules: ['framework', 'category', 'severity'],
          analysis_results: ['analysis_id', 'document_id', 'rule_id']
        }
      };

      if (detail) {
        (astraInfo as any).schemas = astraSchemas;
      }

      schemaInfo.push(astraInfo);
    }

    return NextResponse.json({
      success: true,
      data: database ? schemaInfo[0] : schemaInfo,
      message: 'Schema information retrieved successfully'
    });

  } catch (error) {
    console.error('Schema retrieval error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve schema information',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { pathname } = new URL(request.url);
    const action = pathname.split('/').pop();

    switch (action) {
      case 'migrate':
        return handleMigration(request);
      case 'seed':
        return handleSeeding(request);
      default:
        return NextResponse.json(
          { success: false, error: 'Invalid database action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Database operation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Database operation failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

async function handleMigration(request: NextRequest): Promise<NextResponse> {
  const body: MigrationRequest = await request.json();
  
  // Validate request
  if (!body.database || !body.version || !body.operations) {
    return NextResponse.json(
      { success: false, error: 'Database, version, and operations are required' },
      { status: 400 }
    );
  }

  // In production, you would:
  // 1. Connect to the specified database
  // 2. Check current schema version
  // 3. Validate migration operations
  // 4. Execute migrations in transaction
  // 5. Update schema version
  // 6. Log migration results

  // Mock migration execution
  const migrationResults = body.operations.map(op => ({
    operation: op.type,
    target: op.target,
    status: 'success',
    executedAt: new Date().toISOString()
  }));

  return NextResponse.json({
    success: true,
    data: {
      database: body.database,
      version: body.version,
      operations: migrationResults,
      totalOperations: body.operations.length,
      successfulOperations: migrationResults.length,
      failedOperations: 0
    },
    message: `Migration to version ${body.version} completed successfully`
  });
}

async function handleSeeding(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();
  
  // Validate request
  if (!body.database) {
    return NextResponse.json(
      { success: false, error: 'Database is required' },
      { status: 400 }
    );
  }

  // In production, you would:
  // 1. Connect to the database
  // 2. Check if seeding is needed
  // 3. Insert seed data
  // 4. Create necessary indexes
  // 5. Verify data integrity

  const seedResults = {
    mongodb: {
      users: 3,
      organizations: 1,
      platform_connections: 5,
      analyses: 10,
      action_items: 25
    },
    astradb: {
      policy_documents: 50,
      compliance_rules: 100,
      analysis_results: 200
    }
  };

  const results = seedResults[body.database as keyof typeof seedResults] || {};

  return NextResponse.json({
    success: true,
    data: {
      database: body.database,
      seededCollections: Object.keys(results),
      recordCounts: results,
      totalRecords: Object.values(results).reduce((sum: number, count) => sum + (count as number), 0)
    },
    message: `Database ${body.database} seeded successfully`
  });
}
