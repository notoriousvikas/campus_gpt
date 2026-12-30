export type CategoryId =
  | 'admission'
  | 'academic'
  | 'library'
  | 'hospital'
  | 'placement'
  | 'examination';

export type CategorySelection = CategoryId | 'auto';

export type UserRole = 'student' | 'admin' | 'guest';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface MessageSource {
  documentId: string;
  documentName: string;
  category: CategoryId;
  pageNumber?: number | null;
  chunkIndex: number;
  excerpt: string;
  similarityScore?: number;
}

export interface ProcessingStep {
  id: string;
  label: string;
  detail?: string;
  state: 'active' | 'done' | 'warn';
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  category?: CategoryId;
  sources: MessageSource[];
  followUpQuestions: string[];
  feedback: 'up' | 'down' | null;
  responseTimeMs?: number;
  retrievalLogId?: string;
  sufficientContext?: boolean;
  steps?: ProcessingStep[];
  createdAt: string;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  category: CategorySelection;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  originalFilename: string;
  category: CategoryId;
  mimeType: string;
  sizeBytes: number;
  pageCount: number | null;
  status: 'pending' | 'processing' | 'indexed' | 'failed';
  errorMessage?: string | null;
  chunkCount: number;
  embeddingModel: string;
  embeddingDimensions: number;
  extractedTextPreview: string;
  sourceType: 'upload' | 'sample' | 'faq';
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: CategoryId;
  isIndexed: boolean;
  indexedDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackItem {
  id: string;
  messageId: string;
  question: string;
  response: string;
  category?: CategoryId;
  rating: 'up' | 'down';
  comment?: string;
  createdAt: string;
}

export interface DashboardOverview {
  stats: {
    totalConversations: number;
    totalQuestions: number;
    totalDocuments: number;
    indexedDocuments: number;
    totalChunks: number;
    positiveFeedback: number;
    negativeFeedback: number;
    unansweredQuestions: number;
    avgResponseTimeMs: number;
    avgRetrievalTimeMs: number;
    avgGenerationTimeMs: number;
  };
  categoryBreakdown: Array<{
    category: CategoryId;
    name: string;
    questions: number;
    unanswered: number;
    documents: number;
    chunks: number;
  }>;
  system: {
    groqConfigured: boolean;
    groqModel: string;
    embedding: {
      model: string;
      dimensions: number;
      loaded: boolean;
    };
    chunkSize: number;
    chunkOverlap: number;
    topK: number;
    similarityThreshold: number;
    vectorSearchIndex: string;
  };
}

export interface UnansweredItem {
  id: string;
  query: string;
  category: CategoryId;
  topScore: number;
  chunkCount: number;
  retrievalLatencyMs: number;
  createdAt: string;
}

export interface RetrievalLogItem {
  id: string;
  messageId: string | null;
  originalQuery: string;
  normalizedQuery: string;
  category: CategoryId;
  categorySource: 'manual' | 'auto' | 'memory';
  searchMethod: 'atlas_vector_search' | 'local_cosine_fallback';
  embeddingModel: string;
  embeddingDimensions: number;
  topK: number;
  similarityThreshold: number;
  retrievedChunks: Array<{
    documentId: string;
    documentName: string;
    category: CategoryId;
    pageNumber: number | null;
    chunkIndex: number;
    text: string;
    similarityScore: number;
    hybridScore: number;
    passedThreshold: boolean;
  }>;
  chunkCount: number;
  sufficientContext: boolean;
  isUnanswered: boolean;
  promptInjectionDetected: boolean;
  retrievalLatencyMs: number;
  generationLatencyMs: number;
  totalLatencyMs: number;
  modelUsed: string;
  finalAnswerPreview: string;
  createdAt: string;
}
