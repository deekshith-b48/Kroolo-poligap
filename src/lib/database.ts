import { MongoClient, Db, Collection } from 'mongodb';
import { DataAPIClient } from '@datastax/astra-db-ts';

// MongoDB Connection
let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToMongoDB(): Promise<Db> {
  if (cachedDb) {
    return cachedDb;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not defined');
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(process.env.MONGODB_URI);
    await cachedClient.connect();
  }

  cachedDb = cachedClient.db();
  return cachedDb;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!cachedClient) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not defined');
    }
    cachedClient = new MongoClient(process.env.MONGODB_URI);
    await cachedClient.connect();
  }
  return cachedClient;
}

// Alias for backward compatibility
export const connectToDatabase = async () => {
  const db = await connectToMongoDB();
  return { db };
};

// AstraDB Connection
let astraClient: any = null;

export async function connectToAstraDB() {
  if (astraClient) {
    return astraClient;
  }

  if (!process.env.ASTRA_DB_ID || !process.env.ASTRA_DB_REGION || !process.env.ASTRA_DB_TOKEN) {
    throw new Error('AstraDB environment variables are not defined');
  }

    astraClient = new DataAPIClient(process.env.ASTRA_DB_TOKEN!, {
    environment: 'astra'
  });

  return astraClient;
}

// MongoDB Collections
export async function getUsersCollection(): Promise<Collection> {
  const db = await connectToMongoDB();
  return db.collection('users');
}

export async function getOrganizationsCollection(): Promise<Collection> {
  const db = await connectToMongoDB();
  return db.collection('organizations');
}

export async function getTasksCollection(): Promise<Collection> {
  const db = await connectToMongoDB();
  return db.collection('tasks');
}

export async function getNotificationsCollection(): Promise<Collection> {
  const db = await connectToMongoDB();
  return db.collection('notifications');
}

export async function getActivityLogsCollection(): Promise<Collection> {
  const db = await connectToMongoDB();
  return db.collection('activity_logs');
}

// AstraDB Collections
export async function getDocumentsCollection() {
  const client = await connectToAstraDB();
  return client.namespace('poligap').collection('documents');
}

export async function getComplianceGapsCollection() {
  const client = await connectToAstraDB();
  return client.namespace('poligap').collection('compliance_gaps');
}

export async function getRemediationPlansCollection() {
  const client = await connectToAstraDB();
  return client.namespace('poligap').collection('remediation_plans');
}

export async function getPoliciesCollection() {
  const client = await connectToAstraDB();
  return client.namespace('poligap').collection('policies');
}

export async function getComplianceAnalysisCollection() {
  const client = await connectToAstraDB();
  return client.namespace('poligap').collection('compliance_analysis');
}

// Utility functions
export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export async function withTransaction<T>(
  callback: (session: any) => Promise<T>
): Promise<T> {
  const client = await getMongoClient();
  const session = client.startSession();
  
  try {
    session.startTransaction();
    const result = await callback(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    await session.endSession();
  }
}

// Database initialization
export async function initializeDatabase() {
  try {
    // Initialize MongoDB indexes
    const db = await connectToMongoDB();
    
    // Users collection indexes
    await db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true },
      { key: { orgId: 1 } },
      { key: { role: 1 } }
    ]);

    // Organizations collection indexes
    await db.collection('organizations').createIndexes([
      { key: { ownerId: 1 } },
      { key: { name: 1 } }
    ]);

    // Tasks collection indexes
    await db.collection('tasks').createIndexes([
      { key: { orgId: 1 } },
      { key: { assignedTo: 1 } },
      { key: { status: 1 } },
      { key: { dueDate: 1 } },
      { key: { createdAt: -1 } }
    ]);

    // Notifications collection indexes
    await db.collection('notifications').createIndexes([
      { key: { userId: 1 } },
      { key: { orgId: 1 } },
      { key: { read: 1 } },
      { key: { createdAt: -1 } }
    ]);

    // Activity logs collection indexes
    await db.collection('activity_logs').createIndexes([
      { key: { orgId: 1 } },
      { key: { userId: 1 } },
      { key: { timestamp: -1 } },
      { key: { resourceType: 1 } }
    ]);

    // Initialize AstraDB collections (schema-less, so just ensure they exist)
    const astraClient = await connectToAstraDB();
    const namespace = astraClient.namespace('poligap');
    
    // Create collections if they don't exist
    await Promise.all([
      namespace.createCollection('documents').catch(() => {}), // Ignore if exists
      namespace.createCollection('compliance_gaps').catch(() => {}),
      namespace.createCollection('remediation_plans').catch(() => {}),
      namespace.createCollection('policies').catch(() => {}),
      namespace.createCollection('compliance_analysis').catch(() => {}),
    ]);

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

// Health check
export async function checkDatabaseHealth(): Promise<{
  mongodb: boolean;
  astradb: boolean;
}> {
  const health = {
    mongodb: false,
    astradb: false,
  };

  try {
    const db = await connectToMongoDB();
    await db.admin().ping();
    health.mongodb = true;
  } catch (error) {
    console.error('MongoDB health check failed:', error);
  }

  try {
    const client = await connectToAstraDB();
    await client.namespace('poligap').findCollections();
    health.astradb = true;
  } catch (error) {
    console.error('AstraDB health check failed:', error);
  }

  return health;
}
