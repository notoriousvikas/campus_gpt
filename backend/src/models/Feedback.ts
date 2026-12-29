import mongoose, { Schema, type Document as MongoDoc, type Types } from 'mongoose';
import { CATEGORIES, type CategoryId } from '../config/constants.js';

export interface IFeedback extends MongoDoc {
  messageId: Types.ObjectId;
  conversationId: Types.ObjectId;
  userId: Types.ObjectId;
  question: string;
  response: string;
  category?: CategoryId;
  rating: 'up' | 'down';
  comment?: string;
  createdAt: Date;
}

const feedbackSchema = new Schema<IFeedback>(
  {
    messageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      required: true,
      unique: true,
      index: true,
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    question: {
      type: String,
      required: true,
    },
    response: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: CATEGORIES,
    },
    rating: {
      type: String,
      enum: ['up', 'down'],
      required: true,
      index: true,
    },
    comment: {
      type: String,
      maxlength: 1000,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const Feedback = mongoose.model<IFeedback>('Feedback', feedbackSchema);
