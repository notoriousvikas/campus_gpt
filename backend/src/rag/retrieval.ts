import { type CategoryId } from '../config/constants.js';
import { env } from '../config/env.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { cosineSimilarity } from '../utils/math.js';
import { computeKeywordOverlap, normalizeQueryForSearch } from '../utils/text.js';
import { generateEmbedding } from './embeddings.js';

export interface RetrievedChunk {
  documentId: string;
  documentName: string;
  category: CategoryId;
  pageNumber: number | null;
  chunkIndex: number;
  text: string;
  similarityScore: number;
  hybridScore: number;
  passedThreshold: boolean;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  relevantChunks: RetrievedChunk[];
  sufficientContext: boolean;
  searchMethod: 'atlas_vector_search' | 'local_cosine_fallback';
  embeddingModel: string;
  embeddingDimensions: number;
  normalizedQuery: string;
  retrievalLatencyMs: number;
  topK: number;
  similarityThreshold: number;
}

interface RawSearchCandidate {
  documentId: unknown;
  documentName: string;
  category: CategoryId;
  pageNumber: number | null;
  chunkIndex: number;
  text: string;
  score: number;
}

/**
 * Attempts MongoDB Atlas Vector Search with strict category metadata filtering.
 * Throws if running on a cluster without a configured Vector Search index, triggering
 * the documented local cosine similarity fallback.
 */
async function tryAtlasVectorSearch(
  queryVector: number[],
  category: CategoryId,
  topK: number
): Promise<RawSearchCandidate[]> {
  const results = await DocumentChunk.aggregate<RawSearchCandidate>([
    {
      $vectorSearch: {
        index: env.VECTOR_SEARCH_INDEX,
        path: 'embedding',
        queryVector,
        numCandidates: Math.max(topK * 15, 50),
        limit: topK,
        filter: {
          category: { $eq: category },
        },
      },
    },
    {
      $project: {
        _id: 0,
        documentId: 1,
        documentName: 1,
        category: 1,
        pageNumber: 1,
        chunkIndex: 1,
        text: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);

  return results;
}

/**
 * Documented local cosine similarity fallback executed when Atlas Vector Search
 * is unavailable (e.g., local MongoDB or index not yet created).
 * Enforces strict category filtering so zero cross-category leakage occurs.
 */
async function runLocalCosineFallback(
  queryVector: number[],
  category: CategoryId,
  topK: number
): Promise<RawSearchCandidate[]> {
  const candidates = await DocumentChunk.find({ category })
    .select('documentId documentName category pageNumber chunkIndex text embedding')
    .lean();

  const scored: RawSearchCandidate[] = candidates.map((chunk) => ({
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    category: chunk.category,
    pageNumber: chunk.pageNumber ?? null,
    chunkIndex: chunk.chunkIndex,
    text: chunk.text,
    score: cosineSimilarity(queryVector, chunk.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK * 2); // Grab extra candidates before light hybrid reranking
}

/**
 * End-to-end semantic retrieval with category isolation, typo normalization,
 * threshold filtering, and latency instrumentation.
 */
export async function retrieveRelevantChunks(params: {
  query: string;
  category: CategoryId;
  contextHint?: string;
  topK?: number;
  similarityThreshold?: number;
}): Promise<RetrievalResult> {
  const startTime = performance.now();
  const topK = params.topK ?? env.TOP_K;
  const similarityThreshold = params.similarityThreshold ?? env.SIMILARITY_THRESHOLD;
  const normalizedQuery = normalizeQueryForSearch(params.query);

  // Combine brief conversation hint for follow-up questions like "What documents do I need?"
  const embeddingInput = params.contextHint
    ? `${normalizedQuery} (context: ${normalizeQueryForSearch(params.contextHint).slice(0, 140)})`
    : normalizedQuery;

  const embeddingResult = await generateEmbedding(embeddingInput);

  let rawCandidates: RawSearchCandidate[] = [];
  let searchMethod: 'atlas_vector_search' | 'local_cosine_fallback' = 'atlas_vector_search';

  try {
    rawCandidates = await tryAtlasVectorSearch(embeddingResult.vector, params.category, topK);
    // If Atlas returned nothing because the index isn't populated or missing, double-check via fallback
    if (rawCandidates.length === 0) {
      const count = await DocumentChunk.countDocuments({ category: params.category });
      if (count > 0) {
        searchMethod = 'local_cosine_fallback';
        rawCandidates = await runLocalCosineFallback(
          embeddingResult.vector,
          params.category,
          topK
        );
      }
    }
  } catch {
    searchMethod = 'local_cosine_fallback';
    rawCandidates = await runLocalCosineFallback(embeddingResult.vector, params.category, topK);
  }

  // Light hybrid score blending semantic cosine similarity (88%) + keyword overlap (12%)
  // Keeps semantic matching dominant while boosting exact acronyms/numbers like "75%", "OPD", "CTC".
  const ranked: RetrievedChunk[] = rawCandidates
    .filter((c) => c.category === params.category) // Double-enforce strict category isolation
    .map((candidate) => {
      const simScore = Number(Math.max(0, Math.min(1, candidate.score)).toFixed(4));
      const kwScore = computeKeywordOverlap(normalizedQuery, candidate.text);
      const hybridScore = Number(Math.min(1, simScore * 0.88 + kwScore * 0.12).toFixed(4));
      const passedThreshold = simScore >= similarityThreshold || hybridScore >= similarityThreshold + 0.04;

      return {
        documentId: String(candidate.documentId),
        documentName: candidate.documentName,
        category: candidate.category,
        pageNumber: candidate.pageNumber ?? null,
        chunkIndex: candidate.chunkIndex,
        text: candidate.text,
        similarityScore: simScore,
        hybridScore,
        passedThreshold,
      };
    })
    .sort((a, b) => b.hybridScore - a.hybridScore)
    .slice(0, topK);

  const relevantChunks = ranked.filter((c) => c.passedThreshold);
  const sufficientContext = relevantChunks.length > 0;
  const retrievalLatencyMs = Math.round(performance.now() - startTime);

  return {
    chunks: ranked,
    relevantChunks,
    sufficientContext,
    searchMethod,
    embeddingModel: embeddingResult.model,
    embeddingDimensions: embeddingResult.dimensions,
    normalizedQuery,
    retrievalLatencyMs,
    topK,
    similarityThreshold,
  };
}
