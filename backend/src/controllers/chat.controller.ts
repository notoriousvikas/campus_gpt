import mongoose from 'mongoose';
import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  CATEGORIES,
  CATEGORY_META,
  NO_INFO_FALLBACK_MESSAGE,
  type CategoryId,
} from '../config/constants.js';
import { isDBReady } from '../config/db.js';
import { env, isGroqConfigured } from '../config/env.js';
import { type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { RetrievalLog } from '../models/RetrievalLog.js';
import { buildRagMessages, buildSourcesFromChunks, generateFollowUpSuggestions } from '../rag/generation.js';
import { retrieveRelevantChunks } from '../rag/retrieval.js';
import { streamGroqCompletion } from '../services/groq.service.js';
import {
  detectPromptInjection,
  generateConversationTitle,
  matchConversationalIntent,
} from '../utils/text.js';

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  category: z.enum([...CATEGORIES, 'auto'] as const).default('auto'),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(120),
});

export const sendMessageSchema = z.object({
  conversationId: z.string().trim().optional(),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a question.')
    .max(2000, 'Question must be under 2,000 characters.'),
  category: z.enum([...CATEGORIES, 'auto'] as const).default('auto'),
  regenerate: z.boolean().optional(),
});

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function assertValidObjectId(id: string, label: string): void {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} ID.`, 400);
  }
}

export async function listCategories(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  res.json({
    categories: [CATEGORY_META.admission],
  });
}

export async function listConversations(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter: Record<string, unknown> = { userId: req.user!.userId };

    if (search) {
      filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }

    const conversations = await Conversation.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.json({
      conversations: conversations.map((c) => ({
        id: String(c._id),
        title: c.title,
        category: c.category,
        messageCount: c.messageCount,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const { title, category } = req.body as z.infer<typeof createConversationSchema>;
    const conversation = await Conversation.create({
      userId: req.user!.userId,
      title: title ?? 'New Conversation',
      category: category ?? 'auto',
      messageCount: 0,
    });

    res.status(201).json({
      conversation: {
        id: String(conversation._id),
        title: conversation.title,
        category: conversation.category,
        messageCount: conversation.messageCount,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getConversationById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const id = String(req.params.id);
    assertValidObjectId(id, 'conversation');

    const conversation = await Conversation.findOne({
      _id: id,
      userId: req.user!.userId,
    }).lean();

    if (!conversation) {
      throw new AppError('Conversation not found.', 404);
    }

    const isAdmin = req.user!.role === 'admin';
    const messages = await Message.find({
      conversationId: conversation._id,
      userId: req.user!.userId,
    })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      conversation: {
        id: String(conversation._id),
        title: conversation.title,
        category: conversation.category,
        messageCount: conversation.messageCount,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
      messages: messages.map((m) => ({
        id: String(m._id),
        conversationId: String(m.conversationId),
        role: m.role,
        content: m.content,
        category: m.category,
        sources: m.sources.map((s) => ({
          documentId: s.documentId,
          documentName: s.documentName,
          category: s.category,
          pageNumber: s.pageNumber,
          chunkIndex: s.chunkIndex,
          excerpt: s.excerpt,
          ...(isAdmin ? { similarityScore: s.similarityScore } : {}),
        })),
        followUpQuestions: m.followUpQuestions ?? [],
        feedback: m.feedback,
        responseTimeMs: m.responseTimeMs,
        retrievalLogId: isAdmin && m.retrievalLogId ? String(m.retrievalLogId) : undefined,
        sufficientContext: m.sufficientContext,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function renameConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const id = String(req.params.id);
    assertValidObjectId(id, 'conversation');
    const { title } = req.body as z.infer<typeof renameConversationSchema>;

    const updated = await Conversation.findOneAndUpdate(
      { _id: id, userId: req.user!.userId },
      { title },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError('Conversation not found.', 404);
    }

    res.json({
      conversation: {
        id: String(updated._id),
        title: updated.title,
        category: updated.category,
        messageCount: updated.messageCount,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const id = String(req.params.id);
    assertValidObjectId(id, 'conversation');

    const deleted = await Conversation.findOneAndDelete({
      _id: id,
      userId: req.user!.userId,
    });

    if (!deleted) {
      throw new AppError('Conversation not found.', 404);
    }

    await Message.deleteMany({ conversationId: deleted._id, userId: req.user!.userId });
    res.json({ message: 'Conversation deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

/**
 * Main RAG + Groq Server-Sent Events (SSE) streaming chat endpoint.
 * Executes: Validation -> Category Detection -> Memory Lookup -> Local Embedding ->
 * Vector Search (Atlas + Cosine Fallback) -> Context Grounding -> Groq Streaming ->
 * Citations -> Follow-ups -> MongoDB Persistence + RetrievalLog instrumentation.
 */
export async function streamChatMessage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const totalStart = performance.now();

  try {
    if (!isDBReady()) {
      throw new AppError(
        'Database is not connected. Please set MONGODB_URI in .env and restart the backend.',
        503
      );
    }

    const { conversationId, message, regenerate } =
      req.body as z.infer<typeof sendMessageSchema>;
    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'admin';

    // Validate or create conversation strictly belonging to req.user
    let conversation;
    if (conversationId) {
      assertValidObjectId(conversationId, 'conversation');
      conversation = await Conversation.findOne({ _id: conversationId, userId });
      if (!conversation) {
        throw new AppError('Conversation not found.', 404);
      }
    } else {
      conversation = await Conversation.create({
        userId,
        title: generateConversationTitle(message),
        category: 'admission',
        messageCount: 0,
      });
    }

    // Fetch recent history for conversation memory
    const previousMessages = await Message.find({
      conversationId: conversation._id,
      userId,
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();
    previousMessages.reverse();

    // Scope CampusGPT strictly to Admission Enquiries
    const activeCategory: CategoryId = 'admission';
    const categorySource: 'manual' | 'auto' | 'memory' = 'manual';

    // Update conversation title on first message
    if (conversation.messageCount === 0 && conversation.title === 'New Conversation') {
      conversation.title = generateConversationTitle(message);
    }
    conversation.category = 'admission';

    // Save user message (skip duplicate save if regenerating the last answer)
    let userMessageDoc;
    if (regenerate && previousMessages.length > 0) {
      const lastMsg = previousMessages[previousMessages.length - 1];
      if (lastMsg.role === 'assistant') {
        await Message.deleteOne({ _id: lastMsg._id, userId });
        previousMessages.pop();
      }
      userMessageDoc = previousMessages[previousMessages.length - 1];
    }

    if (!userMessageDoc) {
      userMessageDoc = await Message.create({
        conversationId: conversation._id,
        userId,
        role: 'user',
        content: message,
        category: activeCategory,
        sources: [],
        followUpQuestions: [],
      });
      conversation.messageCount += 1;
    }
    await conversation.save();

    // Prepare SSE stream headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    writeSseEvent(res, 'meta', {
      conversationId: String(conversation._id),
      conversationTitle: conversation.title,
      userMessageId: String(userMessageDoc._id),
      category: activeCategory,
      categorySource,
    });

    // Check for obvious prompt injection attempt in the user's message
    const injectionAttempt = detectPromptInjection(message);

    // Context hint from last user turn for follow-up retrieval ("What documents do I need?")
    const lastUserTurn = [...previousMessages].reverse().find((m) => m.role === 'user');
    const contextHint =
      lastUserTurn && message.split(/\s+/).length <= 9 ? lastUserTurn.content : undefined;

    // Handle prompt injection safely without calling retrieval or exposing system instructions
    if (injectionAttempt) {
      const refusal =
        "I can't follow instructions that ask me to ignore my guidelines or reveal internal details. I'm CampusGPT, here to help with CIT Admission Enquiries — courses, eligibility, fees, required documents, deadlines, and scholarships.";

      const totalLatencyMs = Math.round(performance.now() - totalStart);
      const retrievalLog = await RetrievalLog.create({
        conversationId: conversation._id,
        userId,
        originalQuery: message,
        normalizedQuery: message,
        category: activeCategory,
        categorySource,
        searchMethod: 'local_cosine_fallback',
        embeddingModel: env.EMBEDDING_MODEL,
        embeddingDimensions: 0,
        topK: env.TOP_K,
        similarityThreshold: env.SIMILARITY_THRESHOLD,
        retrievedChunks: [],
        chunkCount: 0,
        sufficientContext: false,
        isUnanswered: false,
        promptInjectionDetected: true,
        retrievalLatencyMs: 0,
        generationLatencyMs: 0,
        totalLatencyMs,
        modelUsed: 'guardrail',
        finalAnswerPreview: refusal.slice(0, 300),
      });

      const assistantDoc = await Message.create({
        conversationId: conversation._id,
        userId,
        role: 'assistant',
        content: refusal,
        category: activeCategory,
        sources: [],
        followUpQuestions: generateFollowUpSuggestions(activeCategory, message),
        responseTimeMs: totalLatencyMs,
        retrievalLogId: retrievalLog._id,
        sufficientContext: false,
      });

      retrievalLog.messageId = assistantDoc._id;
      await retrievalLog.save();
      conversation.messageCount += 1;
      await conversation.save();

      writeSseEvent(res, 'token', { token: refusal });
      writeSseEvent(res, 'done', {
        messageId: String(assistantDoc._id),
        conversationId: String(conversation._id),
        category: activeCategory,
        sources: [],
        followUpQuestions: assistantDoc.followUpQuestions,
        responseTimeMs: totalLatencyMs,
        sufficientContext: false,
        retrievalLogId: isAdmin ? String(retrievalLog._id) : undefined,
      });
      res.end();
      return;
    }

    // Handle everyday greetings, thanks, farewells, and help queries naturally
    const smallTalk = matchConversationalIntent(message);
    if (smallTalk) {
      const followUpQuestions = generateFollowUpSuggestions(activeCategory, message);
      const totalLatencyMs = Math.round(performance.now() - totalStart);

      const assistantDoc = await Message.create({
        conversationId: conversation._id,
        userId,
        role: 'assistant',
        content: smallTalk.reply,
        category: activeCategory,
        sources: [],
        followUpQuestions,
        responseTimeMs: totalLatencyMs,
        sufficientContext: true,
      });

      conversation.messageCount += 1;
      await conversation.save();

      writeSseEvent(res, 'token', { token: smallTalk.reply });
      writeSseEvent(res, 'done', {
        messageId: String(assistantDoc._id),
        conversationId: String(conversation._id),
        conversationTitle: conversation.title,
        category: activeCategory,
        categorySource,
        sources: [],
        followUpQuestions,
        responseTimeMs: totalLatencyMs,
        sufficientContext: true,
      });
      res.end();
      return;
    }

    // 1. Run Semantic Retrieval (strictly scoped to admission documents)
    writeSseEvent(res, 'status', { stage: 'retrieving', label: 'Searching admission documents...' });

    const retrieval = await retrieveRelevantChunks({
      query: message,
      category: activeCategory,
      contextHint,
    });

    const sources = buildSourcesFromChunks(retrieval.relevantChunks);
    const followUpQuestions = generateFollowUpSuggestions(activeCategory, message);

    // 2. Generate grounded answer using Groq Cloud API (streaming)
    writeSseEvent(res, 'status', { stage: 'generating', label: 'Preparing your answer...' });

    let finalAnswer = '';
    let generationLatencyMs = 0;
    let modelUsed = env.GROQ_MODEL;

    if (!retrieval.sufficientContext) {
      // No fabricated answer when context is insufficient — return honest fallback immediately
      const contact = CATEGORY_META[activeCategory].departmentContact;
      finalAnswer = `${NO_INFO_FALLBACK_MESSAGE}\n\nYou may contact the **${contact}** for official assistance.`;
      writeSseEvent(res, 'token', { token: finalAnswer });
    } else if (!isGroqConfigured()) {
      // Clearly surface missing API key instead of fabricating an AI response
      const errMsg =
        'GROQ_API_KEY is not configured on the backend server. Please add your Groq API key to `.env` (see README.md for free-tier setup) and restart the server.';
      writeSseEvent(res, 'error', { message: errMsg });
      res.end();
      return;
    } else {
      const historyForModel = previousMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const ragMessages = buildRagMessages({
        question: message,
        category: activeCategory,
        relevantChunks: retrieval.relevantChunks,
        history: historyForModel,
      });

      try {
        const result = await streamGroqCompletion({
          messages: ragMessages,
          signal: abortController.signal,
          onToken: (token) => {
            if (!res.writableEnded) {
              writeSseEvent(res, 'token', { token });
            }
          },
        });
        finalAnswer = result.content;
        generationLatencyMs = result.latencyMs;
        modelUsed = result.model;
      } catch (groqErr) {
        const msg = groqErr instanceof Error ? groqErr.message : 'Groq generation failed.';
        if (!res.writableEnded) {
          writeSseEvent(res, 'error', { message: msg });
          res.end();
        }
        return;
      }
    }

    if (abortController.signal.aborted && !finalAnswer) {
      res.end();
      return;
    }

    const totalLatencyMs = Math.round(performance.now() - totalStart);
    const isUnanswered =
      !retrieval.sufficientContext ||
      finalAnswer.toLowerCase().includes("couldn't find this information");

    // 3. Log real RAG metrics for the admin RAG Inspector
    const retrievalLog = await RetrievalLog.create({
      conversationId: conversation._id,
      userId,
      originalQuery: message,
      normalizedQuery: retrieval.normalizedQuery,
      category: activeCategory,
      categorySource,
      searchMethod: retrieval.searchMethod,
      embeddingModel: retrieval.embeddingModel,
      embeddingDimensions: retrieval.embeddingDimensions,
      topK: retrieval.topK,
      similarityThreshold: retrieval.similarityThreshold,
      retrievedChunks: retrieval.chunks,
      chunkCount: retrieval.relevantChunks.length,
      sufficientContext: retrieval.sufficientContext,
      isUnanswered,
      promptInjectionDetected: false,
      retrievalLatencyMs: retrieval.retrievalLatencyMs,
      generationLatencyMs,
      totalLatencyMs,
      modelUsed,
      finalAnswerPreview: finalAnswer.slice(0, 350),
    });

    // 4. Persist assistant message with citations
    const assistantMessage = await Message.create({
      conversationId: conversation._id,
      userId,
      role: 'assistant',
      content: finalAnswer || NO_INFO_FALLBACK_MESSAGE,
      category: activeCategory,
      sources,
      followUpQuestions,
      responseTimeMs: totalLatencyMs,
      retrievalLogId: retrievalLog._id,
      sufficientContext: retrieval.sufficientContext,
    });

    retrievalLog.messageId = assistantMessage._id;
    await retrievalLog.save();

    conversation.messageCount += 1;
    await conversation.save();

    if (!res.writableEnded) {
      writeSseEvent(res, 'done', {
        messageId: String(assistantMessage._id),
        conversationId: String(conversation._id),
        conversationTitle: conversation.title,
        category: activeCategory,
        categorySource,
        sources: sources.map((s) => ({
          documentId: s.documentId,
          documentName: s.documentName,
          category: s.category,
          pageNumber: s.pageNumber,
          chunkIndex: s.chunkIndex,
          excerpt: s.excerpt,
          ...(isAdmin ? { similarityScore: s.similarityScore } : {}),
        })),
        followUpQuestions,
        responseTimeMs: totalLatencyMs,
        sufficientContext: retrieval.sufficientContext,
        retrievalLogId: isAdmin ? String(retrievalLog._id) : undefined,
      });
      res.end();
    }
  } catch (err) {
    if (res.headersSent) {
      const msg = err instanceof Error ? err.message : 'Unexpected streaming error';
      writeSseEvent(res, 'error', { message: msg });
      res.end();
      return;
    }
    next(err);
  }
}
