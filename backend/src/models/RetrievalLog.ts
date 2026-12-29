import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export interface IRetrievedChunkLog {
  documentId: string;
  documentName: string;
  category: CategoryId;
  pageNumber: number | null;
  chunkIndex: number;
  text: string;
  similarityScore: number;
  hybridScore: number;
  passedThreshold: boolean;
}

export interface IRetrievalLog extends MongoDoc {
  conversationId?: Types.ObjectId | null;
  messageId?: Types.ObjectId | null;
  userId?: Types.ObjectId | null;
  originalQuery: string;
  normalizedQuery: string;
  category: CategoryId;
  categorySource: 'manual' | 'auto' | 'memory';
  searchMethod: 'atlas_vector_search' | 'local_cosine_fallback';
  embeddingModel: string;
  embeddingDimensions: number;
  topK: number;
  similarityThreshold: number;
  retrievedChunks: IRetrievedChunkLog[];
  chunkCount: number;
  sufficientContext: boolean;
  isUnanswered: boolean;
  promptInjectionDetected: boolean;
  retrievalLatencyMs: number;
  generationLatencyMs: number;
  totalLatencyMs: number;
  modelUsed: string;
  finalAnswerPreview: string;
  createdAt: Date;
}

const retrievedChunkLogSchema = new Schema<IRetrievedChunkLog>(
  {
    documentId: { type: String, required: true },
    documentName: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    pageNumber: { type: Number, default: null },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    similarityScore: { type: Number, required: true },
    hybridScore: { type: Number, required: true },
    passedThreshold: { type: Boolean, required: true },
  },
  { _id: false }
);

const retrievalLogSchema = new Schema<IRetrievalLog>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', default: null, index: true },
    messageId: { type: Schema.Types.ObjectId, ref: 'Message', default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    originalQuery: { type: String, required: true },
    normalizedQuery: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    categorySource: { type: String, enum: ['manual', 'auto', 'memory'], required: true },
    searchMethod: {
      type: String,
      enum: ['atlas_vector_search', 'local_cosine_fallback'],
      required: true,
    },
    embeddingModel: { type: String, required: true },
    embeddingDimensions: { type: Number, required: true },
    topK: { type: Number, required: true },
    similarityThreshold: { type: Number, required: true },
    retrievedChunks: { type: [retrievedChunkLogSchema], default: [] },
    chunkCount: { type: Number, default: 0 },
    sufficientContext: { type: Boolean, required: true, index: true },
    isUnanswered: { type: Boolean, required: true, index: true },
    promptInjectionDetected: { type: Boolean, default: false },
    retrievalLatencyMs: { type: Number, required: true },
    generationLatencyMs: { type: Number, required: true },
    totalLatencyMs: { type: Number, required: true },
    modelUsed: { type: String, required: true },
    finalAnswerPreview: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

retrievalLogSchema.index({ createdAt: -1 });
retrievalLogSchema.index({ isUnanswered: 1, createdAt: -1 });

export const RetrievalLog = mongoose.model<IRetrievalLog>('RetrievalLog', retrievalLogSchema);
