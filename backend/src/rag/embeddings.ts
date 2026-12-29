import path from 'node:path';
import { pipeline, env as transformersEnv } from '@huggingface/transformers';
import { env } from '../config/env.js';

type FeatureExtractionPipeline = Awaited<ReturnType<typeof pipeline<'feature-extraction'>>>;

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;
let loadedModelName: string | null = null;
let detectedDimensions: number | null = null;

/**
 * Configure local disk caching so Transformers.js downloads the model once
 * and reuses it across restarts.
 */
function configureCache(): void {
  const cacheDir = path.resolve(process.cwd(), env.EMBEDDING_CACHE_DIR);
  transformersEnv.cacheDir = cacheDir;
  transformersEnv.allowLocalModels = true;
}

/**
 * Lazily loads and caches the singleton feature-extraction pipeline.
 * Avoids reloading the ONNX model on every request.
 */
export async function getEmbeddingPipeline(): Promise<FeatureExtractionPipeline> {
  if (extractorPromise && loadedModelName === env.EMBEDDING_MODEL) {
    return extractorPromise;
  }

  configureCache();
  loadedModelName = env.EMBEDDING_MODEL;

  extractorPromise = (async () => {
    try {
      console.log(`[Embeddings] Loading local model: ${env.EMBEDDING_MODEL} ...`);
      const extractor = await pipeline('feature-extraction', env.EMBEDDING_MODEL, {
        dtype: 'fp32',
      });
      console.log(`[Embeddings] Model loaded and cached successfully.`);
      return extractor;
    } catch (error) {
      extractorPromise = null;
      loadedModelName = null;
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Failed to load local embedding model "${env.EMBEDDING_MODEL}". Ensure internet access is available on first run to download and cache the model. Original error: ${message}`
      );
    }
  })();

  return extractorPromise;
}

export interface EmbeddingResult {
  vector: number[];
  model: string;
  dimensions: number;
}

/**
 * Generates a real L2-normalized dense embedding vector for a single query or chunk.
 */
export async function generateEmbedding(text: string): Promise<EmbeddingResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Cannot generate embedding for empty text.');
  }

  const extractor = await getEmbeddingPipeline();
  const output = await extractor(trimmed, {
    pooling: 'mean',
    normalize: true,
  });

  const vector = Array.from(output.data as Float32Array);
  detectedDimensions = vector.length;

  return {
    vector,
    model: env.EMBEDDING_MODEL,
    dimensions: vector.length,
  };
}

/**
 * Generates embeddings in small batches to keep memory usage predictable.
 */
export async function generateEmbeddingsBatch(
  texts: string[],
  batchSize = 16
): Promise<{ vectors: number[][]; model: string; dimensions: number }> {
  if (texts.length === 0) {
    return { vectors: [], model: env.EMBEDDING_MODEL, dimensions: detectedDimensions ?? 384 };
  }

  const extractor = await getEmbeddingPipeline();
  const vectors: number[][] = [];
  let dimensions = detectedDimensions ?? 384;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize).map((t) => t.trim() || ' ');
    const output = await extractor(batch, {
      pooling: 'mean',
      normalize: true,
    });

    const nested = output.tolist() as number[][];
    for (const vec of nested) {
      vectors.push(vec);
      dimensions = vec.length;
    }
  }

  detectedDimensions = dimensions;

  return {
    vectors,
    model: env.EMBEDDING_MODEL,
    dimensions,
  };
}

export function getEmbeddingInfo(): { model: string; dimensions: number; loaded: boolean } {
  return {
    model: env.EMBEDDING_MODEL,
    dimensions: detectedDimensions ?? 384,
    loaded: Boolean(extractorPromise),
  };
}
