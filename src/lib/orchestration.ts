/**
 * Async Orchestration System - Message Topics & Workers
 * 
 * This module defines the event-driven architecture for document processing
 * and compliance analysis using message queues and background workers.
 */

// Message Topic Definitions
export enum MessageTopics {
  // Document processing pipeline
  DOCUMENT_UPLOADED = 'document.uploaded',
  DOCUMENT_OCRED = 'document.ocred',
  DOCUMENT_PARSED = 'document.parsed',
  DOCUMENT_EMBEDDINGS = 'document.embeddings',
  
  // Analysis pipeline
  ANALYSIS_STARTED = 'analysis.started',
  ANALYSIS_COMPLETED = 'analysis.completed',
  ANALYSIS_FAILED = 'analysis.failed',
  
  // Connector events
  CONNECTOR_SYNC_STARTED = 'connector.sync.started',
  CONNECTOR_SYNC_COMPLETED = 'connector.sync.completed',
  CONNECTOR_SYNC_FAILED = 'connector.sync.failed',
  
  // Notification events
  NOTIFICATION_SEND = 'notification.send',
  NOTIFICATION_EMAIL = 'notification.email',
  NOTIFICATION_WEBSOCKET = 'notification.websocket',
  
  // Report generation
  REPORT_GENERATE = 'report.generate',
  REPORT_COMPLETED = 'report.completed',
  
  // User actions
  USER_REGISTERED = 'user.registered',
  USER_LOGIN = 'user.login',
  USER_PASSWORD_CHANGED = 'user.password.changed'
}

// Message Payload Interfaces
export interface DocumentUploadedMessage {
  docId: string;
  s3Key: string;
  orgId: string;
  uploadedBy: string;
  filename: string;
  contentType: string;
  size: number;
  timestamp: string;
}

export interface DocumentOcredMessage {
  docId: string;
  versionId: string;
  s3Key: string;
  textPath: string;
  orgId: string;
  ocrEngine: string;
  confidence: number;
  timestamp: string;
}

export interface DocumentParsedMessage {
  docId: string;
  versionId: string;
  orgId: string;
  clauseCount: number;
  normalizedTextSummary: string;
  timestamp: string;
}

export interface DocumentEmbeddingsMessage {
  docId: string;
  versionId: string;
  orgId: string;
  chunkCount: number;
  embeddingModel: string;
  timestamp: string;
}

export interface AnalysisStartedMessage {
  analysisJobId: string;
  orgId: string;
  docIds: string[];
  frameworks: string[];
  createdBy: string;
  timestamp: string;
}

export interface AnalysisCompletedMessage {
  analysisJobId: string;
  orgId: string;
  docIds: string[];
  overallScore: number;
  gapCount: number;
  timestamp: string;
}

export interface ConnectorSyncMessage {
  connectorId: string;
  orgId: string;
  connectorType: string;
  syncType: 'full' | 'incremental';
  documentCount?: number;
  timestamp: string;
}

export interface NotificationMessage {
  userId: string;
  orgId: string;
  type: 'email' | 'websocket' | 'slack';
  title: string;
  message: string;
  data?: any;
  priority: 'low' | 'medium' | 'high' | 'critical';
  timestamp: string;
}

export interface ReportGenerateMessage {
  reportId: string;
  orgId: string;
  templateId: string;
  createdBy: string;
  format: 'pdf' | 'excel' | 'csv';
  filters: any;
  timestamp: string;
}

// Message Queue Configuration
export interface QueueConfig {
  name: string;
  topic: MessageTopics;
  retryAttempts: number;
  retryBackoff: number; // milliseconds
  deadLetterQueue: string;
  batchSize: number;
  visibilityTimeout: number; // seconds
  messageRetention: number; // seconds (7 days = 604800)
}

// Worker Configuration
export interface WorkerConfig {
  name: string;
  queues: MessageTopics[];
  concurrency: number;
  healthCheckInterval: number; // milliseconds
  maxProcessingTime: number; // milliseconds
}

// Queue Configurations
export const QUEUE_CONFIGS: Record<MessageTopics, QueueConfig> = {
  [MessageTopics.DOCUMENT_UPLOADED]: {
    name: 'document-uploaded',
    topic: MessageTopics.DOCUMENT_UPLOADED,
    retryAttempts: 3,
    retryBackoff: 5000, // 5 seconds
    deadLetterQueue: 'document-uploaded-dlq',
    batchSize: 10,
    visibilityTimeout: 300, // 5 minutes
    messageRetention: 604800 // 7 days
  },
  
  [MessageTopics.DOCUMENT_OCRED]: {
    name: 'document-ocred',
    topic: MessageTopics.DOCUMENT_OCRED,
    retryAttempts: 3,
    retryBackoff: 10000, // 10 seconds
    deadLetterQueue: 'document-ocred-dlq',
    batchSize: 5,
    visibilityTimeout: 600, // 10 minutes
    messageRetention: 604800
  },
  
  [MessageTopics.DOCUMENT_PARSED]: {
    name: 'document-parsed',
    topic: MessageTopics.DOCUMENT_PARSED,
    retryAttempts: 3,
    retryBackoff: 15000, // 15 seconds
    deadLetterQueue: 'document-parsed-dlq',
    batchSize: 5,
    visibilityTimeout: 900, // 15 minutes
    messageRetention: 604800
  },
  
  [MessageTopics.DOCUMENT_EMBEDDINGS]: {
    name: 'document-embeddings',
    topic: MessageTopics.DOCUMENT_EMBEDDINGS,
    retryAttempts: 5,
    retryBackoff: 30000, // 30 seconds
    deadLetterQueue: 'document-embeddings-dlq',
    batchSize: 3,
    visibilityTimeout: 1800, // 30 minutes
    messageRetention: 604800
  },
  
  [MessageTopics.ANALYSIS_STARTED]: {
    name: 'analysis-started',
    topic: MessageTopics.ANALYSIS_STARTED,
    retryAttempts: 5,
    retryBackoff: 60000, // 1 minute
    deadLetterQueue: 'analysis-started-dlq',
    batchSize: 1,
    visibilityTimeout: 3600, // 1 hour
    messageRetention: 604800
  },
  
  [MessageTopics.ANALYSIS_COMPLETED]: {
    name: 'analysis-completed',
    topic: MessageTopics.ANALYSIS_COMPLETED,
    retryAttempts: 3,
    retryBackoff: 5000,
    deadLetterQueue: 'analysis-completed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.ANALYSIS_FAILED]: {
    name: 'analysis-failed',
    topic: MessageTopics.ANALYSIS_FAILED,
    retryAttempts: 1,
    retryBackoff: 5000,
    deadLetterQueue: 'analysis-failed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.CONNECTOR_SYNC_STARTED]: {
    name: 'connector-sync-started',
    topic: MessageTopics.CONNECTOR_SYNC_STARTED,
    retryAttempts: 3,
    retryBackoff: 30000,
    deadLetterQueue: 'connector-sync-started-dlq',
    batchSize: 1,
    visibilityTimeout: 3600,
    messageRetention: 604800
  },
  
  [MessageTopics.CONNECTOR_SYNC_COMPLETED]: {
    name: 'connector-sync-completed',
    topic: MessageTopics.CONNECTOR_SYNC_COMPLETED,
    retryAttempts: 3,
    retryBackoff: 5000,
    deadLetterQueue: 'connector-sync-completed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.CONNECTOR_SYNC_FAILED]: {
    name: 'connector-sync-failed',
    topic: MessageTopics.CONNECTOR_SYNC_FAILED,
    retryAttempts: 1,
    retryBackoff: 5000,
    deadLetterQueue: 'connector-sync-failed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.NOTIFICATION_SEND]: {
    name: 'notification-send',
    topic: MessageTopics.NOTIFICATION_SEND,
    retryAttempts: 5,
    retryBackoff: 2000,
    deadLetterQueue: 'notification-send-dlq',
    batchSize: 20,
    visibilityTimeout: 60,
    messageRetention: 259200 // 3 days
  },
  
  [MessageTopics.NOTIFICATION_EMAIL]: {
    name: 'notification-email',
    topic: MessageTopics.NOTIFICATION_EMAIL,
    retryAttempts: 5,
    retryBackoff: 10000,
    deadLetterQueue: 'notification-email-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 259200
  },
  
  [MessageTopics.NOTIFICATION_WEBSOCKET]: {
    name: 'notification-websocket',
    topic: MessageTopics.NOTIFICATION_WEBSOCKET,
    retryAttempts: 3,
    retryBackoff: 1000,
    deadLetterQueue: 'notification-websocket-dlq',
    batchSize: 50,
    visibilityTimeout: 30,
    messageRetention: 86400 // 1 day
  },
  
  [MessageTopics.REPORT_GENERATE]: {
    name: 'report-generate',
    topic: MessageTopics.REPORT_GENERATE,
    retryAttempts: 3,
    retryBackoff: 60000,
    deadLetterQueue: 'report-generate-dlq',
    batchSize: 1,
    visibilityTimeout: 7200, // 2 hours
    messageRetention: 604800
  },
  
  [MessageTopics.REPORT_COMPLETED]: {
    name: 'report-completed',
    topic: MessageTopics.REPORT_COMPLETED,
    retryAttempts: 3,
    retryBackoff: 5000,
    deadLetterQueue: 'report-completed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.USER_REGISTERED]: {
    name: 'user-registered',
    topic: MessageTopics.USER_REGISTERED,
    retryAttempts: 3,
    retryBackoff: 5000,
    deadLetterQueue: 'user-registered-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 604800
  },
  
  [MessageTopics.USER_LOGIN]: {
    name: 'user-login',
    topic: MessageTopics.USER_LOGIN,
    retryAttempts: 3,
    retryBackoff: 2000,
    deadLetterQueue: 'user-login-dlq',
    batchSize: 20,
    visibilityTimeout: 60,
    messageRetention: 259200
  },
  
  [MessageTopics.USER_PASSWORD_CHANGED]: {
    name: 'user-password-changed',
    topic: MessageTopics.USER_PASSWORD_CHANGED,
    retryAttempts: 3,
    retryBackoff: 5000,
    deadLetterQueue: 'user-password-changed-dlq',
    batchSize: 10,
    visibilityTimeout: 300,
    messageRetention: 259200
  }
};

// Worker Configurations
export const WORKER_CONFIGS: Record<string, WorkerConfig> = {
  'ocr-worker': {
    name: 'ocr-worker',
    queues: [MessageTopics.DOCUMENT_UPLOADED],
    concurrency: 3,
    healthCheckInterval: 30000, // 30 seconds
    maxProcessingTime: 600000 // 10 minutes
  },
  
  'parser-worker': {
    name: 'parser-worker',
    queues: [MessageTopics.DOCUMENT_OCRED],
    concurrency: 5,
    healthCheckInterval: 30000,
    maxProcessingTime: 900000 // 15 minutes
  },
  
  'embedding-worker': {
    name: 'embedding-worker',
    queues: [MessageTopics.DOCUMENT_PARSED],
    concurrency: 2,
    healthCheckInterval: 30000,
    maxProcessingTime: 1800000 // 30 minutes
  },
  
  'analysis-orchestrator': {
    name: 'analysis-orchestrator',
    queues: [MessageTopics.DOCUMENT_EMBEDDINGS, MessageTopics.ANALYSIS_STARTED],
    concurrency: 1,
    healthCheckInterval: 60000, // 1 minute
    maxProcessingTime: 3600000 // 1 hour
  },
  
  'notification-worker': {
    name: 'notification-worker',
    queues: [
      MessageTopics.NOTIFICATION_SEND,
      MessageTopics.NOTIFICATION_EMAIL,
      MessageTopics.NOTIFICATION_WEBSOCKET,
      MessageTopics.ANALYSIS_COMPLETED,
      MessageTopics.USER_REGISTERED
    ],
    concurrency: 10,
    healthCheckInterval: 15000,
    maxProcessingTime: 300000 // 5 minutes
  },
  
  'connector-worker': {
    name: 'connector-worker',
    queues: [
      MessageTopics.CONNECTOR_SYNC_STARTED,
      MessageTopics.CONNECTOR_SYNC_COMPLETED,
      MessageTopics.CONNECTOR_SYNC_FAILED
    ],
    concurrency: 3,
    healthCheckInterval: 60000,
    maxProcessingTime: 7200000 // 2 hours
  },
  
  'report-worker': {
    name: 'report-worker',
    queues: [MessageTopics.REPORT_GENERATE],
    concurrency: 2,
    healthCheckInterval: 60000,
    maxProcessingTime: 7200000 // 2 hours
  },
  
  'audit-worker': {
    name: 'audit-worker',
    queues: [
      MessageTopics.USER_LOGIN,
      MessageTopics.USER_PASSWORD_CHANGED,
      MessageTopics.ANALYSIS_COMPLETED,
      MessageTopics.DOCUMENT_UPLOADED
    ],
    concurrency: 20,
    healthCheckInterval: 30000,
    maxProcessingTime: 60000 // 1 minute
  }
};

// Message Producer Interface
export interface MessageProducer {
  publish<T>(topic: MessageTopics, payload: T, options?: PublishOptions): Promise<string>;
  publishBatch<T>(topic: MessageTopics, payloads: T[], options?: PublishOptions): Promise<string[]>;
}

export interface PublishOptions {
  delay?: number; // milliseconds to delay message delivery
  deduplicationId?: string; // for message deduplication
  groupId?: string; // for message grouping/ordering
  attributes?: Record<string, string>; // custom message attributes
}

// Message Consumer Interface
export interface MessageConsumer {
  subscribe<T>(topic: MessageTopics, handler: MessageHandler<T>): Promise<void>;
  unsubscribe(topic: MessageTopics): Promise<void>;
  stop(): Promise<void>;
}

export type MessageHandler<T> = (payload: T, context: MessageContext) => Promise<void>;

export interface MessageContext {
  messageId: string;
  topic: MessageTopics;
  timestamp: Date;
  attempt: number;
  maxAttempts: number;
  attributes: Record<string, string>;
  
  // Acknowledge successful processing
  ack(): Promise<void>;
  
  // Reject message and send to DLQ
  nack(reason?: string): Promise<void>;
  
  // Reject message and retry with delay
  retry(delayMs?: number): Promise<void>;
}

// Dead Letter Queue Interface
export interface DeadLetterQueueService {
  getMessages(queueName: string, limit?: number): Promise<DeadLetterMessage[]>;
  reprocessMessage(messageId: string): Promise<void>;
  deleteMessage(messageId: string): Promise<void>;
  getQueueStats(queueName: string): Promise<QueueStats>;
}

export interface DeadLetterMessage {
  messageId: string;
  originalTopic: MessageTopics;
  payload: any;
  errorReason: string;
  failedAt: Date;
  attemptCount: number;
  originalTimestamp: Date;
}

export interface QueueStats {
  queueName: string;
  messageCount: number;
  oldestMessage?: Date;
  newestMessage?: Date;
}

// Worker Health Monitoring
export interface WorkerHealth {
  workerId: string;
  workerName: string;
  status: 'healthy' | 'warning' | 'critical' | 'stopped';
  lastHeartbeat: Date;
  messagesProcessed: number;
  messagesInProgress: number;
  messagesFailed: number;
  averageProcessingTime: number; // milliseconds
  uptimeSeconds: number;
  memoryUsage?: number; // MB
  cpuUsage?: number; // percentage
}

export interface WorkerMonitoring {
  getWorkerHealth(workerId: string): Promise<WorkerHealth>;
  getAllWorkerHealth(): Promise<WorkerHealth[]>;
  getQueueDepth(topic: MessageTopics): Promise<number>;
  getProcessingMetrics(workerId: string, timeRange: 'hour' | 'day' | 'week'): Promise<ProcessingMetrics>;
}

export interface ProcessingMetrics {
  totalMessages: number;
  successfulMessages: number;
  failedMessages: number;
  averageProcessingTime: number;
  throughputPerMinute: number;
  errorRate: number;
  timestamps: Date[];
  values: number[];
}

/**
 * Document Processing Flow Example:
 * 
 * 1. User uploads file → API registers doc → enqueues 'document.uploaded' with {docId, s3Key, orgId}
 * 2. OCR worker picks 'document.uploaded' → runs OCR → stores normalized text to S3 → 
 *    writes 'document_versions' and enqueues 'document.ocred'
 * 3. Parser worker picks 'document.ocred' → clause splitting + metadata → 
 *    store clauses, enqueue 'document.parsed'
 * 4. Embedding worker picks 'document.parsed' → chunks text → calls embedding model → 
 *    writes vectors to AstraDB and marks version processed → enqueues 'document.embeddings'
 * 5. Analysis orchestrator picks up 'document.embeddings' → runs compliance rules + 
 *    LLM gap detection → writes 'document_analysis', enqueues 'analysis.completed'
 * 6. Notifications worker sends results to user and updates dashboard via WebSocket
 */
