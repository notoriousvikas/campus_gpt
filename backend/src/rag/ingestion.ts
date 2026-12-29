import path from 'node:path';
import { createRequire } from 'node:module';
import mammoth from 'mammoth';
import { type Types } from 'mongoose';
import { type CategoryId } from '../config/constants.js';
import { DocumentModel, type IDocument } from '../models/Document.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { cleanExtractedText } from '../utils/text.js';
import { splitDocumentText } from './chunking.js';
import { generateEmbeddingsBatch } from './embeddings.js';

const require = createRequire(import.meta.url);

export interface ExtractedDocument {
  text: string;
  pageCount: number | null;
}

/**
 * Extracts raw text from PDF, DOCX, TXT, or Markdown buffers using pure Node.js libraries.
 */
export async function extractTextFromBuffer(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<ExtractedDocument> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === '.pdf' || mimeType === 'application/pdf') {
    // Load internal lib path directly to avoid pdf-parse's index.js self-test quirk in ESM
    const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
      dataBuffer: Buffer,
      options?: { pagerender?: (pageData: unknown) => Promise<string> }
    ) => Promise<{ text: string; numpages: number }>;

    const pageTexts: string[] = [];
    const data = await pdfParse(buffer, {
      pagerender: async (pageData: unknown) => {
        const typedPage = pageData as {
          getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
        };
        const content = await typedPage.getTextContent();
        const text = content.items.map((item) => item.str ?? '').join(' ');
        pageTexts.push(text);
        return text;
      },
    });

    const combined =
      pageTexts.length > 0 ? pageTexts.join('\n\n[PAGE_BREAK]\n\n') : data.text;

    return {
      text: cleanExtractedText(combined),
      pageCount: data.numpages ?? (pageTexts.length || 1),
    };
  }

  if (
    ext === '.docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const cleaned = cleanExtractedText(result.value);
    return {
      text: cleaned,
      pageCount: null,
    };
  }

  if (
    ext === '.txt' ||
    ext === '.md' ||
    mimeType === 'text/plain' ||
    mimeType === 'text/markdown'
  ) {
    const raw = buffer.toString('utf-8');
    const cleaned = cleanExtractedText(raw);
    const pageMarkers = cleaned.match(/\[Page\s+\d+\]/gi);
    return {
      text: cleaned,
      pageCount: pageMarkers ? pageMarkers.length : 1,
    };
  }

  throw new Error(`Unsupported file extension: ${ext}`);
}

export interface IngestDocumentParams {
  name: string;
  originalFilename: string;
  category: CategoryId;
  mimeType: string;
  buffer: Buffer;
  sourceType?: 'upload' | 'sample' | 'faq';
  uploadedBy?: Types.ObjectId | string | null;
  isDemoData?: boolean;
  existingDocumentId?: Types.ObjectId | string;
}

/**
 * Full Document Ingestion Pipeline:
 * 1. Extract text -> 2. Clean -> 3. Chunk -> 4. Embed locally (Transformers.js) -> 5. Store chunks + metadata
 */
export async function ingestDocumentBuffer(params: IngestDocumentParams): Promise<IDocument> {
  const {
    name,
    originalFilename,
    category,
    mimeType,
    buffer,
    sourceType = 'upload',
    uploadedBy = null,
    isDemoData = false,
    existingDocumentId,
  } = params;

  let doc: IDocument;
  if (existingDocumentId) {
    const found = await DocumentModel.findById(existingDocumentId);
    if (!found) {
      throw new Error(`Document ${existingDocumentId} not found for re-indexing.`);
    }
    doc = found;
    doc.status = 'processing';
    doc.errorMessage = null;
    await doc.save();
  } else {
    doc = await DocumentModel.create({
      name: name.trim(),
      originalFilename,
      category,
      mimeType,
      sizeBytes: buffer.length,
      status: 'processing',
      sourceType,
      uploadedBy: uploadedBy ?? null,
      isDemoData,
    });
  }

  try {
    const extracted = await extractTextFromBuffer(buffer, originalFilename, mimeType);
    if (!extracted.text || extracted.text.length < 20) {
      throw new Error('Could not extract meaningful text from the uploaded document.');
    }

    doc.pageCount = extracted.pageCount;
    doc.rawText = extracted.text;
    doc.extractedTextPreview = extracted.text.slice(0, 1500);

    const chunks = await splitDocumentText(extracted.text);
    if (chunks.length === 0) {
      throw new Error('Document produced zero text chunks after splitting.');
    }

    const { vectors, model, dimensions } = await generateEmbeddingsBatch(
      chunks.map((c) => c.text)
    );

    // Replace old chunks cleanly (supports re-indexing)
    await DocumentChunk.deleteMany({ documentId: doc._id });

    const chunkDocs = chunks.map((chunk, idx) => ({
      documentId: doc._id,
      documentName: doc.name,
      category: doc.category,
      text: chunk.text,
      embedding: vectors[idx],
      embeddingModel: model,
      embeddingDimensions: dimensions,
      pageNumber: chunk.pageNumber,
      chunkIndex: chunk.chunkIndex,
      uploadDate: new Date(),
    }));

    await DocumentChunk.insertMany(chunkDocs);

    doc.status = 'indexed';
    doc.chunkCount = chunkDocs.length;
    doc.embeddingModel = model;
    doc.embeddingDimensions = dimensions;
    doc.errorMessage = null;
    await doc.save();

    return doc;
  } catch (error) {
    doc.status = 'failed';
    doc.errorMessage = error instanceof Error ? error.message : String(error);
    await doc.save();
    throw error;
  }
}

/**
 * Re-index an existing document from its stored raw text.
 */
export async function reindexStoredDocument(documentId: string): Promise<IDocument> {
  const doc = await DocumentModel.findById(documentId).select('+rawText');
  if (!doc) {
    throw new Error('Document not found');
  }
  if (!doc.rawText || doc.rawText.trim().length < 20) {
    throw new Error('Stored raw text is empty; please re-upload the file.');
  }

  doc.status = 'processing';
  doc.errorMessage = null;
  await doc.save();

  try {
    const chunks = await splitDocumentText(doc.rawText);
    const { vectors, model, dimensions } = await generateEmbeddingsBatch(
      chunks.map((c) => c.text)
    );

    await DocumentChunk.deleteMany({ documentId: doc._id });

    const chunkDocs = chunks.map((chunk, idx) => ({
      documentId: doc._id,
      documentName: doc.name,
      category: doc.category,
      text: chunk.text,
      embedding: vectors[idx],
      embeddingModel: model,
      embeddingDimensions: dimensions,
      pageNumber: chunk.pageNumber,
      chunkIndex: chunk.chunkIndex,
      uploadDate: new Date(),
    }));

    await DocumentChunk.insertMany(chunkDocs);

    doc.status = 'indexed';
    doc.chunkCount = chunkDocs.length;
    doc.embeddingModel = model;
    doc.embeddingDimensions = dimensions;
    await doc.save();

    return doc;
  } catch (error) {
    doc.status = 'failed';
    doc.errorMessage = error instanceof Error ? error.message : String(error);
    await doc.save();
    throw error;
  }
}

/**
 * Deletes a document AND all of its associated vector chunks.
 */
export async function deleteDocumentAndChunks(documentId: string): Promise<boolean> {
  const deleted = await DocumentModel.findByIdAndDelete(documentId);
  if (!deleted) return false;
  await DocumentChunk.deleteMany({ documentId: deleted._id });
  return true;
}
