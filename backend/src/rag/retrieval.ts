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
  queries?: string[];
  category: CategoryId;
  contextHint?: string;
  topK?: number;
  similarityThreshold?: number;
}): Promise<RetrievalResult> {
  const startTime = performance.now();
  const topK = params.topK ?? env.TOP_K;
  const similarityThreshold = params.similarityThreshold ?? env.SIMILARITY_THRESHOLD;
  const normalizedQuery = normalizeQueryForSearch(params.query);

  const queryList =
    params.queries && params.queries.length > 0
      ? Array.from(new Set(params.queries.map((q) => normalizeQueryForSearch(q)).filter(Boolean))).slice(0, 3)
      : [normalizedQuery];

  let searchMethod: 'atlas_vector_search' | 'local_cosine_fallback' = 'atlas_vector_search';
  let embeddingModel = env.EMBEDDING_MODEL;
  let embeddingDimensions = 384;

  // Deduplicate chunks across multi-query retrieval, keeping the highest score per chunk
  const mergedMap = new Map<string, RetrievedChunk>();

  for (let qi = 0; qi < queryList.length; qi++) {
    const qText = queryList[qi];
    const embeddingInput =
      qi === 0 && params.contextHint
        ? `${qText} (context: ${normalizeQueryForSearch(params.contextHint).slice(0, 140)})`
        : qText;

    const embeddingResult = await generateEmbedding(embeddingInput);
    embeddingModel = embeddingResult.model;
    embeddingDimensions = embeddingResult.dimensions;

    let rawCandidates: RawSearchCandidate[] = [];
    try {
      rawCandidates = await tryAtlasVectorSearch(embeddingResult.vector, params.category, topK);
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

    for (const candidate of rawCandidates) {
      if (candidate.category !== params.category) continue;
      const simScore = Number(Math.max(0, Math.min(1, candidate.score)).toFixed(4));
      const kwScore = computeKeywordOverlap(qText, candidate.text);
      const hybridScore = Number(Math.min(1, simScore * 0.88 + kwScore * 0.12).toFixed(4));
      const passedThreshold =
        simScore >= similarityThreshold || hybridScore >= similarityThreshold + 0.04;

      const key = `${String(candidate.documentId)}:${candidate.chunkIndex}`;
      const existing = mergedMap.get(key);
      if (!existing || hybridScore > existing.hybridScore) {
        mergedMap.set(key, {
          documentId: String(candidate.documentId),
          documentName: candidate.documentName,
          category: candidate.category,
          pageNumber: candidate.pageNumber ?? null,
          chunkIndex: candidate.chunkIndex,
          text: candidate.text,
          similarityScore: simScore,
          hybridScore,
          passedThreshold,
        });
      }
    }
  }

  const ranked = Array.from(mergedMap.values())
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
    embeddingModel,
    embeddingDimensions,
    normalizedQuery,
    retrievalLatencyMs,
    topK,
    similarityThreshold,
  };
}
