import mongoose from 'mongoose';
import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { isDBReady } from '../config/db.js';
import { type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Feedback } from '../models/Feedback.js';
import { Message } from '../models/Message.js';

export const feedbackSchema = z.object({
  messageId: z.string().trim().min(1),
  rating: z.enum(['up', 'down']),
  comment: z.string().trim().max(1000).optional(),
});

export async function submitFeedback(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const { messageId, rating, comment } = req.body as z.infer<typeof feedbackSchema>;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      throw new AppError('Invalid message ID.', 400);
    }

    const assistantMsg = await Message.findOne({
      _id: messageId,
      userId: req.user!.userId,
      role: 'assistant',
    });

    if (!assistantMsg) {
      throw new AppError('Message not found.', 404);
    }

    // Find the immediately preceding user question in the conversation
    const userMsg = await Message.findOne({
      conversationId: assistantMsg.conversationId,
      role: 'user',
      createdAt: { $lte: assistantMsg.createdAt },
    })
      .sort({ createdAt: -1 })
      .lean();

    assistantMsg.feedback = rating;
    await assistantMsg.save();

    await Feedback.findOneAndUpdate(
      { messageId: assistantMsg._id },
      {
        messageId: assistantMsg._id,
        conversationId: assistantMsg.conversationId,
        userId: assistantMsg.userId,
        question: userMsg?.content ?? '(Unknown question)',
        response: assistantMsg.content,
        category: assistantMsg.category,
        rating,
        comment,
      },
      { upsert: true, new: true }
    );

    res.json({
      message: 'Feedback saved. Thank you!',
      messageId: String(assistantMsg._id),
      rating,
    });
  } catch (err) {
    next(err);
  }
}

export async function listFeedback(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const rating =
      req.query.rating === 'up' || req.query.rating === 'down' ? req.query.rating : undefined;

    const items = await Feedback.find(rating ? { rating } : {})
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    res.json({
      feedback: items.map((f) => ({
        id: String(f._id),
        messageId: String(f.messageId),
        question: f.question,
        response: f.response,
        category: f.category,
        rating: f.rating,
        comment: f.comment,
        createdAt: f.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}
