import mongoose from 'mongoose';
import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { CATEGORIES, type CategoryId } from '../config/constants.js';
import { isDBReady } from '../config/db.js';
import { type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { DocumentModel } from '../models/Document.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import {
  deleteDocumentAndChunks,
  ingestDocumentBuffer,
  reindexStoredDocument,
} from '../rag/ingestion.js';

const uploadMetaSchema = z.object({
  category: z.enum(CATEGORIES),
  name: z.string().trim().min(2).max(200).optional(),
});

export async function listDocuments(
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

    const filter = category ? { category } : {};
    const docs = await DocumentModel.find(filter).sort({ createdAt: -1 }).lean();

    res.json({
      documents: docs.map((d) => ({
        id: String(d._id),
        name: d.name,
        originalFilename: d.originalFilename,
        category: d.category,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        pageCount: d.pageCount,
        status: d.status,
        errorMessage: d.errorMessage,
        chunkCount: d.chunkCount,
        embeddingModel: d.embeddingModel,
        embeddingDimensions: d.embeddingDimensions,
        extractedTextPreview: d.extractedTextPreview,
        sourceType: d.sourceType,
        isDemoData: d.isDemoData,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadDocument(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    if (!req.file) {
      throw new AppError('Please attach a PDF, DOCX, TXT, or MD file to upload.', 400);
    }

    const parsed = uploadMetaSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        'Please specify a valid document category (admission, academic, library, hospital, placement, examination).',
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const docName =
      parsed.data.name || req.file.originalname.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');

    const doc = await ingestDocumentBuffer({
      name: docName,
      originalFilename: req.file.originalname,
      category: parsed.data.category,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
      sourceType: 'upload',
      uploadedBy: req.user!.userId,
      isDemoData: false,
    });

    res.status(201).json({
      message: 'Document uploaded and indexed successfully.',
      document: {
        id: String(doc._id),
        name: doc.name,
        originalFilename: doc.originalFilename,
        category: doc.category,
        sizeBytes: doc.sizeBytes,
        pageCount: doc.pageCount,
        status: doc.status,
        chunkCount: doc.chunkCount,
        embeddingModel: doc.embeddingModel,
        embeddingDimensions: doc.embeddingDimensions,
        extractedTextPreview: doc.extractedTextPreview,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentDetails(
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
      throw new AppError('Invalid document ID.', 400);
    }

    const doc = await DocumentModel.findById(id).select('+rawText').lean();
    if (!doc) {
      throw new AppError('Document not found.', 404);
    }

    const chunks = await DocumentChunk.find({ documentId: doc._id })
      .sort({ chunkIndex: 1 })
      .select('chunkIndex pageNumber text embeddingDimensions embeddingModel uploadDate')
      .lean();

    res.json({
      document: {
        id: String(doc._id),
        name: doc.name,
        originalFilename: doc.originalFilename,
        category: doc.category,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        pageCount: doc.pageCount,
        status: doc.status,
        chunkCount: doc.chunkCount,
        embeddingModel: doc.embeddingModel,
        embeddingDimensions: doc.embeddingDimensions,
        extractedText: doc.rawText || doc.extractedTextPreview,
        isDemoData: doc.isDemoData,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
      chunks,
    });
  } catch (err) {
    next(err);
  }
}

export async function reindexDocument(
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
      throw new AppError('Invalid document ID.', 400);
    }

    const doc = await reindexStoredDocument(id);
    res.json({
      message: 'Document re-indexed successfully.',
      document: {
        id: String(doc._id),
        name: doc.name,
        status: doc.status,
        chunkCount: doc.chunkCount,
        embeddingModel: doc.embeddingModel,
        embeddingDimensions: doc.embeddingDimensions,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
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
      throw new AppError('Invalid document ID.', 400);
    }

    const deleted = await deleteDocumentAndChunks(id);
    if (!deleted) {
      throw new AppError('Document not found.', 404);
    }

    res.json({ message: 'Document and all associated vector chunks deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
