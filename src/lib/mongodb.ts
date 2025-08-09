import { MongoClient, Db, ServerApiVersion } from 'mongodb';

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/poligap';
const options = {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === 'development') {
  // In development mode, use a global variable so that the value
  // is preserved across module reloads caused by HMR (Hot Module Replacement).
  let globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };

  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  // In production mode, it's best to not use a global variable.
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export async function connectToDatabase(): Promise<Db> {
  try {
    const client = await clientPromise;
    return client.db('poligap');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
    throw error;
  }
}

export async function connectToClient(): Promise<MongoClient> {
  try {
    return await clientPromise;
  } catch (error) {
    console.error('Failed to connect to MongoDB client:', error);
    throw error;
  }
}

// Health check function
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const client = await clientPromise;
    await client.db('admin').command({ ping: 1 });
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}

// Initialize indexes and collections
export async function initializeDatabase(): Promise<void> {
  try {
    const db = await connectToDatabase();

    // Create collections if they don't exist (following recommended data model)
    const collections = [
      'users',
      'orgs', 
      'documents',
      'document_versions',
      'document_clauses',
      'connectors',
      'analysis_jobs',
      'document_analysis',
      'actions',
      'audit',
      'reports',
      'events'
    ];

    for (const collectionName of collections) {
      const collectionExists = await db.listCollections({ name: collectionName }).hasNext();
      if (!collectionExists) {
        await db.createCollection(collectionName);
        console.log(`Created collection: ${collectionName}`);
      }
    }

    // Create indexes for better performance
    await createIndexes(db);
    
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

async function createIndexes(db: Db): Promise<void> {
  try {
    // Users collection indexes
    await db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true },
      { key: { orgId: 1 } },
      { key: { roles: 1 } },
      { key: { createdAt: -1 } }
    ]);

    // Organizations (orgs) collection indexes
    await db.collection('orgs').createIndexes([
      { key: { name: 1 } },
      { key: { billingPlan: 1 } },
      { key: { createdAt: -1 } }
    ]);

    // Documents collection indexes
    await db.collection('documents').createIndexes([
      { key: { orgId: 1, title: 1 } },
      { key: { owner: 1, createdAt: -1 } },
      { key: { platform: 1 } },
      { key: { tags: 1 } },
      { key: { createdAt: -1 } },
      { key: { title: 'text' } } // Full-text search on title
    ]);

    // Document versions collection indexes
    await db.collection('document_versions').createIndexes([
      { key: { docId: 1, createdAt: -1 } },
      { key: { s3Key: 1 }, unique: true },
      { key: { processedAt: -1 } },
      { key: { createdAt: -1 } }
    ]);

    // Document clauses collection indexes
    await db.collection('document_clauses').createIndexes([
      { key: { versionId: 1 } },
      { key: { clauseHash: 1 } },
      { key: { start: 1, end: 1 } },
      { key: { clauseText: 'text' } } // Full-text search on clause text
    ]);

    // Connectors collection indexes
    await db.collection('connectors').createIndexes([
      { key: { orgId: 1, type: 1 } },
      { key: { status: 1 } },
      { key: { lastSynced: -1 } }
    ]);

    // Analysis jobs collection indexes
    await db.collection('analysis_jobs').createIndexes([
      { key: { orgId: 1, status: 1 } },
      { key: { createdBy: 1, createdAt: -1 } },
      { key: { docIds: 1 } },
      { key: { status: 1, createdAt: -1 } }
    ]);

    // Document analysis collection indexes
    await db.collection('document_analysis').createIndexes([
      { key: { docVersionId: 1 }, unique: true },
      { key: { complianceScore: -1 } },
      { key: { frameworks: 1 } },
      { key: { 'gaps.severity': 1 } }
    ]);

    // Actions collection indexes (tasking)
    await db.collection('actions').createIndexes([
      { key: { orgId: 1, assignedTo: 1 } },
      { key: { status: 1, dueDate: 1 } },
      { key: { priority: 1, createdAt: -1 } },
      { key: { type: 1 } }
    ]);

    // Audit collection indexes (append-only)
    await db.collection('audit').createIndexes([
      { key: { orgId: 1, timestamp: -1 } },
      { key: { userId: 1, timestamp: -1 } },
      { key: { action: 1, timestamp: -1 } },
      { key: { resourceType: 1, resourceId: 1 } },
      { key: { timestamp: -1 } }
    ]);

    // Reports collection indexes
    await db.collection('reports').createIndexes([
      { key: { orgId: 1, status: 1 } },
      { key: { createdBy: 1, createdAt: -1 } },
      { key: { templateId: 1 } },
      { key: { status: 1, createdAt: -1 } }
    ]);

    // Events collection indexes (activity feed)
    await db.collection('events').createIndexes([
      { key: { orgId: 1, timestamp: -1 } },
      { key: { userId: 1, timestamp: -1 } },
      { key: { type: 1, timestamp: -1 } },
      { key: { entityType: 1, entityId: 1 } },
      { key: { timestamp: -1 } }
    ]);

    console.log('Database indexes created successfully');
    
  } catch (error) {
    console.error('Failed to create indexes:', error);
    throw error;
  }
}

export default clientPromise;
