import { MongoClient, Db, ServerApiVersion } from 'mongodb';

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/poligap';
const useMockDatabase = process.env.USE_MOCK_DATABASE === 'true';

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

// If using mock database, create a dummy promise
if (useMockDatabase) {
  console.log('Using mock database for development...');
  clientPromise = Promise.reject(new Error('Mock database - no real connection'));
} else if (process.env.NODE_ENV === 'development') {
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
  // If using mock database, return mock immediately
  if (useMockDatabase) {
    console.log('Returning mock database for development...');
    return createMockDatabase();
  }
  
  try {
    const client = await clientPromise;
    return client.db('poligap');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
    
    // In development mode, return a mock database if MongoDB is not available
    if (process.env.NODE_ENV === 'development') {
      console.log('Using mock database for development...');
      return createMockDatabase();
    }
    
    throw error;
  }
}

// Mock database for development when MongoDB is not available
function createMockDatabase(): any {
  const mockCollections = new Map();
  
  return {
    collection: (name: string) => {
      if (!mockCollections.has(name)) {
        mockCollections.set(name, createMockCollection());
      }
      return mockCollections.get(name);
    },
    listCollections: () => ({ hasNext: () => Promise.resolve(false) }),
    createCollection: (name: string) => Promise.resolve(mockCollections.set(name, createMockCollection())),
    command: () => Promise.resolve({ ok: 1 })
  };
}

function createMockCollection(): any {
  const data = new Map();
  let idCounter = 1;
  
  return {
    findOne: (query: any) => {
      console.log('Mock findOne called with:', query);
      // Return demo user for auth
      if (query.email === 'admin@poligap.com') {
        return Promise.resolve({
          _id: { toString: () => 'demo-user-id' },
          email: 'admin@poligap.com',
          name: 'Demo Admin',
          role: 'admin',
          organizationId: 'demo-org-id',
          permissions: ['*'],
          isActive: true,
          createdAt: new Date(),
          lastLogin: new Date()
        });
      }
      return Promise.resolve(null);
    },
    find: () => ({
      toArray: () => Promise.resolve([]),
      limit: () => ({ toArray: () => Promise.resolve([]) }),
      sort: () => ({ toArray: () => Promise.resolve([]) })
    }),
    insertOne: (doc: any) => {
      const id = `mock-id-${idCounter++}`;
      data.set(id, { ...doc, _id: id });
      return Promise.resolve({ insertedId: id });
    },
    insertMany: (docs: any[]) => {
      const insertedIds = docs.map(() => `mock-id-${idCounter++}`);
      return Promise.resolve({ insertedIds });
    },
    updateOne: () => Promise.resolve({ modifiedCount: 1 }),
    updateMany: () => Promise.resolve({ modifiedCount: 1 }),
    deleteOne: () => Promise.resolve({ deletedCount: 1 }),
    deleteMany: () => Promise.resolve({ deletedCount: 1 }),
    countDocuments: () => Promise.resolve(0),
    createIndexes: () => Promise.resolve(),
    aggregate: () => ({ toArray: () => Promise.resolve([]) })
  };
}

export async function connectToClient(): Promise<MongoClient> {
  // If using mock database, throw an error for client connections
  if (useMockDatabase) {
    throw new Error('Mock database does not support client connections');
  }
  
  try {
    return await clientPromise;
  } catch (error) {
    console.error('Failed to connect to MongoDB client:', error);
    throw error;
  }
}

// Health check function
export async function checkDatabaseHealth(): Promise<boolean> {
  // If using mock database, always return true
  if (useMockDatabase) {
    console.log('Mock database health check - OK');
    return true;
  }
  
  try {
    const client = await clientPromise;
    await client.db('admin').command({ ping: 1 });
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    
    // In development mode, assume mock database is healthy
    if (process.env.NODE_ENV === 'development') {
      console.log('Using mock database - health check passed');
      return true;
    }
    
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
