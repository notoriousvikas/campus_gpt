import mongoose from 'mongoose';
import type { Response, NextFunction } from 'express';
import { CATEGORIES, CATEGORY_META } from '../config/constants.js';
import { isDBReady } from '../config/db.js';
import { env, isGroqConfigured } from '../config/env.js';
import { type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Conversation } from '../models/Conversation.js';
import { DocumentModel } from '../models/Document.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { Feedback } from '../models/Feedback.js';
import { Message } from '../models/Message.js';
import { RetrievalLog } from '../models/RetrievalLog.js';
import { getEmbeddingInfo } from '../rag/embeddings.js';

export async function getDashboardOverview(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const [
      totalConversations,
      totalQuestions,
      totalDocuments,
      indexedDocuments,
      totalChunks,
      positiveFeedback,
      negativeFeedback,
      unansweredCount,
      avgLatencyAgg,
      questionsByCatAgg,
      docsByCatAgg,
    ] = await Promise.all([
      Conversation.countDocuments(),
      Message.countDocuments({ role: 'user' }),
      DocumentModel.countDocuments(),
      DocumentModel.countDocuments({ status: 'indexed' }),
      DocumentChunk.countDocuments(),
      Feedback.countDocuments({ rating: 'up' }),
      Feedback.countDocuments({ rating: 'down' }),
      RetrievalLog.countDocuments({ isUnanswered: true }),
      RetrievalLog.aggregate<{ avgTotal: number; avgRetrieval: number; avgGeneration: number }>([
        {
          $group: {
            _id: null,
            avgTotal: { $avg: '$totalLatencyMs' },
            avgRetrieval: { $avg: '$retrievalLatencyMs' },
            avgGeneration: { $avg: '$generationLatencyMs' },
          },
        },
      ]),
      RetrievalLog.aggregate<{ _id: string; count: number; unanswered: number }>([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            unanswered: { $sum: { $cond: ['$isUnanswered', 1, 0] } },
          },
        },
      ]),
      DocumentModel.aggregate<{ _id: string; count: number; chunks: number }>([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            chunks: { $sum: '$chunkCount' },
          },
        },
      ]),
    ]);

    const questionMap = new Map(questionsByCatAgg.map((x) => [x._id, x]));
    const docMap = new Map(docsByCatAgg.map((x) => [x._id, x]));

    const categoryBreakdown = CATEGORIES.map((id) => ({
      category: id,
      name: CATEGORY_META[id].shortName,
      questions: questionMap.get(id)?.count ?? 0,
      unanswered: questionMap.get(id)?.unanswered ?? 0,
      documents: docMap.get(id)?.count ?? 0,
      chunks: docMap.get(id)?.chunks ?? 0,
    }));

    const latency = avgLatencyAgg[0] ?? {
      avgTotal: 0,
      avgRetrieval: 0,
      avgGeneration: 0,
    };

    res.json({
      stats: {
        totalConversations,
        totalQuestions,
        totalDocuments,
        indexedDocuments,
        totalChunks,
        positiveFeedback,
        negativeFeedback,
        unansweredQuestions: unansweredCount,
        avgResponseTimeMs: Math.round(latency.avgTotal || 0),
        avgRetrievalTimeMs: Math.round(latency.avgRetrieval || 0),
        avgGenerationTimeMs: Math.round(latency.avgGeneration || 0),
      },
      categoryBreakdown,
      system: {
        groqConfigured: isGroqConfigured(),
        groqModel: env.GROQ_MODEL,
        embedding: getEmbeddingInfo(),
        chunkSize: env.CHUNK_SIZE,
        chunkOverlap: env.CHUNK_OVERLAP,
        topK: env.TOP_K,
        similarityThreshold: env.SIMILARITY_THRESHOLD,
        vectorSearchIndex: env.VECTOR_SEARCH_INDEX,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUnansweredQuestions(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const logs = await RetrievalLog.find({ isUnanswered: true })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      unanswered: logs.map((l) => ({
        id: String(l._id),
        query: l.originalQuery,
        category: l.category,
        topScore: l.retrievedChunks[0]?.similarityScore ?? 0,
        chunkCount: l.chunkCount,
        retrievalLatencyMs: l.retrievalLatencyMs,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getRetrievalLogs(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const limit = Math.min(Number(req.query.limit) || 40, 100);
    const category =
      typeof req.query.category === 'string' && CATEGORIES.includes(req.query.category as never)
        ? req.query.category
        : undefined;

    const logs = await RetrievalLog.find(category ? { category } : {})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({
      logs: logs.map((l) => ({
        id: String(l._id),
        messageId: l.messageId ? String(l.messageId) : null,
        originalQuery: l.originalQuery,
        normalizedQuery: l.normalizedQuery,
        category: l.category,
        categorySource: l.categorySource,
        searchMethod: l.searchMethod,
        embeddingModel: l.embeddingModel,
        embeddingDimensions: l.embeddingDimensions,
        topK: l.topK,
        similarityThreshold: l.similarityThreshold,
        retrievedChunks: l.retrievedChunks,
        chunkCount: l.chunkCount,
        sufficientContext: l.sufficientContext,
        isUnanswered: l.isUnanswered,
        promptInjectionDetected: l.promptInjectionDetected,
        retrievalLatencyMs: l.retrievalLatencyMs,
        generationLatencyMs: l.generationLatencyMs,
        totalLatencyMs: l.totalLatencyMs,
        modelUsed: l.modelUsed,
        finalAnswerPreview: l.finalAnswerPreview,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getRetrievalLogById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid retrieval log ID.', 400);
    }

    const log = await RetrievalLog.findById(id).lean();
    if (!log) {
      throw new AppError('Retrieval log not found.', 404);
    }

    res.json({
      log: {
        ...log,
        id: String(log._id),
        messageId: log.messageId ? String(log.messageId) : null,
      },
    });
  } catch (err) {
    next(err);
  }
}
