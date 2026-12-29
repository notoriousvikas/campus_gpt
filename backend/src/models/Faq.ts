import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export interface IFaq extends MongoDoc {
  question: string;
  answer: string;
  category: CategoryId;
  indexedDocumentId?: Types.ObjectId | null;
  isIndexed: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const faqSchema = new Schema<IFaq>(
  {
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
      index: true,
    },
    indexedDocumentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    isIndexed: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Faq = mongoose.model<IFaq>('Faq', faqSchema);
