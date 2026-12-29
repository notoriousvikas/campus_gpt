import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export type DocumentStatus = 'pending' | 'processing' | 'indexed' | 'failed';

export interface IDocument extends MongoDoc {
  name: string;
  originalFilename: string;
  category: CategoryId;
  mimeType: string;
  sizeBytes: number;
  pageCount: number | null;
  status: DocumentStatus;
  errorMessage?: string | null;
  chunkCount: number;
  embeddingModel: string;
  embeddingDimensions: number;
  extractedTextPreview: string;
  rawText: string;
  sourceType: 'upload' | 'sample' | 'faq';
  uploadedBy?: Types.ObjectId | null;
  isDemoData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
      index: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      default: 0,
    },
    pageCount: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'indexed', 'failed'],
      default: 'pending',
      index: true,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    embeddingModel: {
      type: String,
      default: '',
    },
    embeddingDimensions: {
      type: Number,
      default: 0,
    },
    extractedTextPreview: {
      type: String,
      default: '',
    },
    rawText: {
      type: String,
      default: '',
      select: false,
    },
    sourceType: {
      type: String,
      enum: ['upload', 'sample', 'faq'],
      default: 'upload',
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

documentSchema.index({ category: 1, status: 1, createdAt: -1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);
