import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export interface IMessageSource {
  documentId: string;
  documentName: string;
  category: CategoryId;
  pageNumber?: number | null;
  chunkIndex: number;
  excerpt: string;
  similarityScore?: number;
}

export type MessageFeedback = 'up' | 'down' | null;

export interface IMessageStep {
  id: string;
  label: string;
  detail?: string;
  state: 'active' | 'done' | 'warn';
  durationMs?: number;
}

export interface IMessage extends MongoDoc {
  conversationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  category?: CategoryId;
  sources: IMessageSource[];
  steps: IMessageStep[];
  followUpQuestions: string[];
  feedback: MessageFeedback;
  responseTimeMs?: number;
  retrievalLogId?: Types.ObjectId | null;
  sufficientContext?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const sourceSchema = new Schema<IMessageSource>(
  {
    documentId: { type: String, required: true },
    documentName: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    pageNumber: { type: Number, default: null },
    chunkIndex: { type: Number, required: true },
    excerpt: { type: String, required: true },
    similarityScore: { type: Number },
  },
  { _id: false }
);

const stepSchema = new Schema<IMessageStep>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    detail: { type: String },
    state: { type: String, enum: ['active', 'done', 'warn'], default: 'done' },
    durationMs: { type: Number },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: CATEGORIES,
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    steps: {
      type: [stepSchema],
      default: [],
    },
    followUpQuestions: {
      type: [String],
      default: [],
    },
    feedback: {
      type: String,
      enum: ['up', 'down', null],
      default: null,
    },
    responseTimeMs: {
      type: Number,
    },
    retrievalLogId: {
      type: Schema.Types.ObjectId,
      ref: 'RetrievalLog',
      default: null,
    },
    sufficientContext: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

export const Message = mongoose.model<IMessage>('Message', messageSchema);
