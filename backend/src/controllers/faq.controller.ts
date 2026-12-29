import mongoose from 'mongoose';
import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { CATEGORIES, type CategoryId } from '../config/constants.js';
import { isDBReady } from '../config/db.js';
import { type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Faq } from '../models/Faq.js';
import { deleteDocumentAndChunks, ingestDocumentBuffer } from '../rag/ingestion.js';

export const faqSchema = z.object({
  question: z.string().trim().min(5, 'Question is too short').max(500),
  answer: z.string().trim().min(5, 'Answer is too short').max(4000),
  category: z.enum(CATEGORIES),
  indexNow: z.boolean().default(true),
});

async function indexFaqIntoKnowledgeBase(faq: {
  _id: unknown;
  question: string;
  answer: string;
  category: CategoryId;
  indexedDocumentId?: mongoose.Types.ObjectId | null;
  createdBy?: mongoose.Types.ObjectId | null;
}): Promise<mongoose.Types.ObjectId> {
  const content = `[Page 1]\nFAQ Entry (${faq.category.toUpperCase()})\nQuestion: ${faq.question}\nAnswer: ${faq.answer}\n`;
  const buffer = Buffer.from(content, 'utf-8');
  const title = `FAQ: ${faq.question.slice(0, 72)}`;

  const doc = await ingestDocumentBuffer({
    name: title,
    originalFilename: `faq_${String(faq._id)}.txt`,
    category: faq.category,
    mimeType: 'text/plain',
    buffer,
    sourceType: 'faq',
    uploadedBy: faq.createdBy ?? null,
    isDemoData: false,
    existingDocumentId: faq.indexedDocumentId ?? undefined,
  });

  return doc._id as mongoose.Types.ObjectId;
}

export async function listFaqs(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const category =
      typeof req.query.category === 'string' && CATEGORIES.includes(req.query.category as CategoryId)
        ? req.query.category
        : undefined;

    const faqs = await Faq.find(category ? { category } : {}).sort({ createdAt: -1 }).lean();
    res.json({
      faqs: faqs.map((f) => ({
        id: String(f._id),
        question: f.question,
        answer: f.answer,
        category: f.category,
        isIndexed: f.isIndexed,
        indexedDocumentId: f.indexedDocumentId ? String(f.indexedDocumentId) : null,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createFaq(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const { question, answer, category, indexNow } = req.body as z.infer<typeof faqSchema>;
    const faq = await Faq.create({
      question,
      answer,
      category,
      createdBy: new mongoose.Types.ObjectId(req.user!.userId),
      isIndexed: false,
    });

    if (indexNow) {
      const docId = await indexFaqIntoKnowledgeBase(faq);
      faq.indexedDocumentId = docId;
      faq.isIndexed = true;
      await faq.save();
    }

    res.status(201).json({
      faq: {
        id: String(faq._id),
        question: faq.question,
        answer: faq.answer,
        category: faq.category,
        isIndexed: faq.isIndexed,
        indexedDocumentId: faq.indexedDocumentId ? String(faq.indexedDocumentId) : null,
        createdAt: faq.createdAt,
        updatedAt: faq.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateFaq(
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
      throw new AppError('Invalid FAQ ID.', 400);
    }

    const { question, answer, category, indexNow } = req.body as z.infer<typeof faqSchema>;
    const faq = await Faq.findById(id);
    if (!faq) {
      throw new AppError('FAQ not found.', 404);
    }

    faq.question = question;
    faq.answer = answer;
    faq.category = category;

    if (indexNow) {
      const docId = await indexFaqIntoKnowledgeBase(faq);
      faq.indexedDocumentId = docId;
      faq.isIndexed = true;
    }

    await faq.save();

    res.json({
      faq: {
        id: String(faq._id),
        question: faq.question,
        answer: faq.answer,
        category: faq.category,
        isIndexed: faq.isIndexed,
        indexedDocumentId: faq.indexedDocumentId ? String(faq.indexedDocumentId) : null,
        createdAt: faq.createdAt,
        updatedAt: faq.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function indexFaq(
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
      throw new AppError('Invalid FAQ ID.', 400);
    }

    const faq = await Faq.findById(id);
    if (!faq) {
      throw new AppError('FAQ not found.', 404);
    }

    const docId = await indexFaqIntoKnowledgeBase(faq);
    faq.indexedDocumentId = docId;
    faq.isIndexed = true;
    await faq.save();

    res.json({
      message: 'FAQ indexed into knowledge base successfully.',
      faq: {
        id: String(faq._id),
        isIndexed: faq.isIndexed,
        indexedDocumentId: String(docId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteFaq(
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
      throw new AppError('Invalid FAQ ID.', 400);
    }

    const faq = await Faq.findByIdAndDelete(id);
    if (!faq) {
      throw new AppError('FAQ not found.', 404);
    }

    if (faq.indexedDocumentId) {
      await deleteDocumentAndChunks(String(faq.indexedDocumentId));
    }

    res.json({ message: 'FAQ deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
