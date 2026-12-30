import { z } from 'zod';
import Groq from 'groq-sdk';
import { env, isGroqConfigured } from '../config/env.js';
import {
  expandShortAdmissionQuery,
  normalizeQueryForSearch,
  stripLeadingGreeting,
} from '../utils/text.js';
import type { HistoryMessage } from './generation.js';

const rewrittenQuerySchema = z.object({
  correctedQuery: z.string().trim().min(1).max(400),
  searchQueries: z.array(z.string().trim().min(2).max(240)).min(1).max(3),
});

export interface QueryRewriteResult {
  correctedQuery: string;
  searchQueries: string[];
  usedLLM: boolean;
  latencyMs: number;
}

let cachedClient: Groq | null = null;

function getClient(): Groq {
  if (!cachedClient) {
    cachedClient = new Groq({
      apiKey: env.GROQ_API_KEY,
      timeout: 5000,
      maxRetries: 0,
    });
  }
  return cachedClient;
}

/**
 * Safely parses and validates the JSON object returned by the LLM query rewriter.
 */
export function parseRewrittenQueryJson(
  rawJson: string,
  fallbackQuery: string
): { correctedQuery: string; searchQueries: string[] } {
  try {
    const cleaned = rawJson
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    const validated = rewrittenQuerySchema.safeParse(parsed);
    if (validated.success) {
      return {
        correctedQuery: validated.data.correctedQuery,
        searchQueries: validated.data.searchQueries,
      };
    }
  } catch {
    // Fall back deterministically below
  }

  const expanded = expandShortAdmissionQuery(stripLeadingGreeting(fallbackQuery));
  const normalized = normalizeQueryForSearch(expanded);
  return {
    correctedQuery: normalized,
    searchQueries: [normalized],
  };
}

/**
 * Sends the user's raw (possibly misspelled, shorthand, or follow-up) message
 * to Groq LLM first in strict JSON mode to produce clean, optimal search queries
 * for vector retrieval. Gracefully falls back to deterministic normalization if
 * Groq is unconfigured or times out.
 */
export async function rewriteQueryWithLLM(
  rawQuery: string,
  history: HistoryMessage[] = []
): Promise<QueryRewriteResult> {
  const start = performance.now();
  const deterministicClean = normalizeQueryForSearch(
    expandShortAdmissionQuery(stripLeadingGreeting(rawQuery))
  );

  if (!isGroqConfigured()) {
    return {
      correctedQuery: deterministicClean,
      searchQueries: [deterministicClean],
      usedLLM: false,
      latencyMs: Math.round(performance.now() - start),
    };
  }

  const recentContext = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 220)}`)
    .join('\n');

  const systemPrompt = `You are a query-rewriting preprocessor for a college admission & campus RAG search engine (Campus Institute of Technology - CIT).
Given the user's raw message (which may contain severe spelling mistakes, SMS shorthand, broken grammar, Hinglish, or follow-up pronouns) and optional recent chat context, output ONLY a valid JSON object with:
{
  "correctedQuery": "A clean, grammatically correct English version of what the user is asking",
  "searchQueries": ["1 to 3 concise, keyword-rich semantic search queries tailored to retrieve exact sections from college handbooks (fees, courses, eligibility, deadlines, documents, scholarships, CGPA, placements, internships, clubs, hostel)"]
}

Rules:
- Preserve all numbers, branch names (CSE, AI&DS, ECE, ME, M.Tech, MCA, MBA), and specific terms.
- If the message is a follow-up (e.g., "and hostel?", "what docs?", "for mba?"), resolve it using the recent conversation context.
- Output strictly valid JSON with keys "correctedQuery" and "searchQueries" only. No markdown, no extra text.`;

  const userPrompt = recentContext
    ? `Recent conversation:\n${recentContext}\n\nRaw user message: ${rawQuery}`
    : `Raw user message: ${rawQuery}`;

  try {
    const client = getClient();
    const completion = await client.chat.completions.create({
      model: env.GROQ_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 220,
      response_format: { type: 'json_object' },
      stream: false,
    });

    const rawContent = completion.choices[0]?.message?.content ?? '';
    const parsed = parseRewrittenQueryJson(rawContent, rawQuery);

    return {
      correctedQuery: parsed.correctedQuery,
      searchQueries: parsed.searchQueries,
      usedLLM: true,
      latencyMs: Math.round(performance.now() - start),
    };
  } catch {
    return {
      correctedQuery: deterministicClean,
      searchQueries: [deterministicClean],
      usedLLM: false,
      latencyMs: Math.round(performance.now() - start),
    };
  }
}
