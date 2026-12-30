import Groq from 'groq-sdk';
import { env, isGroqConfigured } from '../config/env.js';

export interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface StreamOptions {
  messages: ChatCompletionMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  onToken: (token: string) => void;
}

export interface CompletionResult {
  content: string;
  model: string;
  latencyMs: number;
}

let cachedClient: Groq | null = null;

function getClient(): Groq {
  if (!isGroqConfigured()) {
    throw new Error(
      'GROQ_API_KEY is not configured. Add your Groq API key to .env (get a free key at https://console.groq.com/keys).'
    );
  }
  if (!cachedClient) {
    cachedClient = new Groq({
      apiKey: env.GROQ_API_KEY,
      timeout: env.GROQ_TIMEOUT_MS,
      maxRetries: 0, // We implement explicit controlled retries below
    });
  }
  return cachedClient;
}

function isRetryableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const status = (err as Error & { status?: number }).status;
  if (status === 429 || (status && status >= 500)) return true;
  const msg = err.message.toLowerCase();
  return msg.includes('timeout') || msg.includes('rate limit') || msg.includes('econnreset');
}

function formatGroqError(err: unknown): string {
  if (!(err instanceof Error)) return 'Failed to generate response from Groq API.';
  const status = (err as Error & { status?: number }).status;
  if (status === 401) {
    return 'Invalid GROQ_API_KEY. Please check your Groq API credentials in .env.';
  }
  if (status === 429) {
    return 'Groq API rate limit reached. Please wait a few seconds and try again.';
  }
  if (status === 404 || err.message.toLowerCase().includes('model')) {
    return `Configured Groq model "${env.GROQ_MODEL}" is unavailable or deprecated. Please update GROQ_MODEL in .env.`;
  }
  if (err.message.toLowerCase().includes('timeout') || err.name === 'AbortError') {
    return 'Generation timed out or was cancelled.';
  }
  return `Groq service error: ${err.message}`;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Streams tokens from Groq Cloud API with timeout, abort support, and limited retry handling.
 */
export async function streamGroqCompletion(options: StreamOptions): Promise<CompletionResult> {
  const client = getClient();
  const startTime = performance.now();
  let lastError: unknown;

  for (let attempt = 0; attempt <= env.GROQ_MAX_RETRIES; attempt++) {
    try {
      const stream = await client.chat.completions.create(
        {
          model: env.GROQ_MODEL,
          messages: options.messages,
          temperature: options.temperature ?? env.GROQ_TEMPERATURE,
          max_tokens: options.maxTokens ?? env.GROQ_MAX_TOKENS,
          stream: true,
        },
        { signal: options.signal }
      );

      let fullContent = '';

      for await (const chunk of stream) {
        if (options.signal?.aborted) {
          break;
        }
        const token = chunk.choices[0]?.delta?.content ?? '';
        if (token) {
          fullContent += token;
          options.onToken(token);
        }
      }

      return {
        content: fullContent.trim(),
        model: env.GROQ_MODEL,
        latencyMs: Math.round(performance.now() - startTime),
      };
    } catch (err) {
      if (options.signal?.aborted) {
        return {
          content: '',
          model: env.GROQ_MODEL,
          latencyMs: Math.round(performance.now() - startTime),
        };
      }
      lastError = err;
      if (attempt < env.GROQ_MAX_RETRIES && isRetryableError(err)) {
        await sleep(600 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  throw new Error(formatGroqError(lastError));
}

/**
 * Performs live web-search-grounded completion via Groq Cloud API:
 * Uses `browser_search` on GPT-OSS models (e.g., openai/gpt-oss-120b) or falls back
 * seamlessly to Groq's built-in `groq/compound` web-search model.
 * Streams/emits tokens via onToken and returns real latency.
 */
export async function streamGroqWebSearch(options: {
  messages: ChatCompletionMessage[];
  signal?: AbortSignal;
  onToken: (token: string) => void;
}): Promise<CompletionResult> {
  const client = getClient();
  const startTime = performance.now();

  const tryBrowserSearch = async () => {
    const isGptOss = env.GROQ_MODEL.toLowerCase().includes('gpt-oss');
    if (isGptOss) {
      const payload = {
        model: env.GROQ_MODEL,
        messages: options.messages,
        temperature: 0.25,
        max_completion_tokens: Math.max(env.GROQ_MAX_TOKENS, 1200),
        tools: [{ type: 'browser_search' }],
        stream: false,
      };
      const completion = await client.chat.completions.create(
        payload as unknown as Parameters<typeof client.chat.completions.create>[0],
        { signal: options.signal }
      );
      const text =
        (completion as { choices?: Array<{ message?: { content?: string } }> }).choices?.[0]
          ?.message?.content?.trim() ?? '';
      return { text, model: `${env.GROQ_MODEL} (web)` };
    }

    // Fallback directly to Groq Compound model for built-in web search
    const compoundCompletion = await client.chat.completions.create(
      {
        model: 'groq/compound',
        messages: options.messages,
        temperature: 0.25,
        max_tokens: Math.max(env.GROQ_MAX_TOKENS, 1200),
        stream: false,
      },
      { signal: options.signal }
    );
    const text = compoundCompletion.choices[0]?.message?.content?.trim() ?? '';
    return { text, model: 'groq/compound' };
  };

  let result: { text: string; model: string };
  try {
    result = await tryBrowserSearch();
    if (!result.text) {
      throw new Error('Empty web search response');
    }
  } catch (primaryErr) {
    if (options.signal?.aborted) {
      return { content: '', model: env.GROQ_MODEL, latencyMs: Math.round(performance.now() - startTime) };
    }
    // Secondary fallback to groq/compound if primary model rejected browser_search
    try {
      const fallbackCompletion = await client.chat.completions.create(
        {
          model: 'groq/compound',
          messages: options.messages,
          temperature: 0.25,
          max_tokens: Math.max(env.GROQ_MAX_TOKENS, 1200),
          stream: false,
        },
        { signal: options.signal }
      );
      const text = fallbackCompletion.choices[0]?.message?.content?.trim() ?? '';
      if (!text) throw primaryErr;
      result = { text, model: 'groq/compound' };
    } catch {
      throw new Error(formatGroqError(primaryErr));
    }
  }

  // Emit answer smoothly in small chunks so the UI renders with natural typing cadence
  const words = result.text.split(/(\s+)/);
  let buffer = '';
  for (let i = 0; i < words.length; i++) {
    if (options.signal?.aborted) break;
    buffer += words[i];
    if (buffer.length >= 24 || i === words.length - 1) {
      options.onToken(buffer);
      buffer = '';
    }
  }

  return {
    content: result.text,
    model: result.model,
    latencyMs: Math.round(performance.now() - startTime),
  };
}

/**
 * Non-streaming Groq completion used for evaluation suite or short helper tasks.
 */
export async function createGroqCompletion(
  messages: ChatCompletionMessage[],
  overrides?: { temperature?: number; maxTokens?: number }
): Promise<CompletionResult> {
  const client = getClient();
  const startTime = performance.now();
  let lastError: unknown;

  for (let attempt = 0; attempt <= env.GROQ_MAX_RETRIES; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: env.GROQ_MODEL,
        messages,
        temperature: overrides?.temperature ?? env.GROQ_TEMPERATURE,
        max_tokens: overrides?.maxTokens ?? env.GROQ_MAX_TOKENS,
        stream: false,
      });

      const content = completion.choices[0]?.message?.content?.trim() ?? '';
      return {
        content,
        model: env.GROQ_MODEL,
        latencyMs: Math.round(performance.now() - startTime),
      };
    } catch (err) {
      lastError = err;
      if (attempt < env.GROQ_MAX_RETRIES && isRetryableError(err)) {
        await sleep(600 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  throw new Error(formatGroqError(lastError));
}
