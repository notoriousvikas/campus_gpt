import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export interface IDocumentChunk extends MongoDoc {
  documentId: Types.ObjectId;
  documentName: string;
  category: CategoryId;
  text: string;
  embedding: number[];
  embeddingModel: string;
  embeddingDimensions: number;
  pageNumber: number | null;
  chunkIndex: number;
  uploadDate: Date;
}

const documentChunkSchema = new Schema<IDocumentChunk>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    documentName: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    embeddingModel: {
      type: String,
      required: true,
    },
    embeddingDimensions: {
      type: Number,
      required: true,
    },
    pageNumber: {
      type: Number,
      default: null,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    uploadDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

documentChunkSchema.index({ category: 1, documentId: 1 });
documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });

export const DocumentChunk = mongoose.model<IDocumentChunk>('DocumentChunk', documentChunkSchema);
