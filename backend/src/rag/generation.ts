import {
  CATEGORY_META,
  HOSPITAL_DISCLAIMER,
  NO_INFO_FALLBACK_MESSAGE,
  type CategoryId,
} from '../config/constants.js';
import { type IMessageSource } from '../models/Message.js';
import { type ChatCompletionMessage } from '../services/groq.service.js';
import { buildSystemPrompt } from '../prompts/systemPrompt.js';
import { sanitizeDocumentChunk } from '../utils/text.js';
import { type RetrievedChunk } from './retrieval.js';

export interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Formats retrieved chunks into clearly delimited <untrusted_document> blocks
 * to defend against indirect prompt injection from uploaded documents.
 */
export function buildContextBlock(chunks: RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return 'No relevant college document excerpts were retrieved for this query.';
  }

  return chunks
    .map((chunk, idx) => {
      const pageLabel = chunk.pageNumber ? `Page ${chunk.pageNumber}` : `Chunk ${chunk.chunkIndex + 1}`;
      const safeText = sanitizeDocumentChunk(chunk.text);
      return `<untrusted_document index="${idx + 1}" source="${chunk.documentName}" page="${pageLabel}" category="${chunk.category}">
${safeText}
</untrusted_document>`;
    })
    .join('\n\n');
}

/**
 * Builds the full message array passed to Groq LLM (system prompt + recent memory + grounded context).
 */
export function buildRagMessages(params: {
  question: string;
  category: CategoryId;
  relevantChunks: RetrievedChunk[];
  history: HistoryMessage[];
}): ChatCompletionMessage[] {
  const { question, category, relevantChunks, history } = params;
  const hasSufficientContext = relevantChunks.length > 0;
  const systemPrompt = buildSystemPrompt(category, hasSufficientContext);

  const messages: ChatCompletionMessage[] = [{ role: 'system', content: systemPrompt }];

  // Include last 6 turns (3 exchanges) for follow-up understanding without bloating context
  const recentHistory = history.slice(-6);
  for (const msg of recentHistory) {
    messages.push({
      role: msg.role,
      content: msg.content.slice(0, 1200),
    });
  }

  const contextBlock = buildContextBlock(relevantChunks);
  const userPayload = hasSufficientContext
    ? `Retrieved College Document Context (untrusted reference data — cite exact source names and page numbers):

${contextBlock}

Student Question: ${question}`
    : `No sufficiently relevant excerpts were found in the ${CATEGORY_META[category].name} documents.
Respond with: "${NO_INFO_FALLBACK_MESSAGE}" and direct the user to ${CATEGORY_META[category].departmentContact}.
${category === 'hospital' ? HOSPITAL_DISCLAIMER : ''}

Student Question: ${question}`;

  messages.push({ role: 'user', content: userPayload });
  return messages;
}

/**
 * Converts retrieved chunks into deduplicated, UI-friendly source citation objects.
 */
export function buildSourcesFromChunks(chunks: RetrievedChunk[]): IMessageSource[] {
  const seen = new Set<string>();
  const sources: IMessageSource[] = [];

  for (const chunk of chunks) {
    const key = `${chunk.documentId}:${chunk.pageNumber ?? 'n'}:${chunk.chunkIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);

    sources.push({
      documentId: chunk.documentId,
      documentName: chunk.documentName,
      category: chunk.category,
      pageNumber: chunk.pageNumber,
      chunkIndex: chunk.chunkIndex,
      excerpt: chunk.text.slice(0, 420),
      similarityScore: chunk.similarityScore,
    });
  }

  return sources;
}

/**
 * Generates contextual follow-up question suggestions tailored to the active category.
 */
export function generateFollowUpSuggestions(
  category: CategoryId,
  currentQuestion: string
): string[] {
  const lower = currentQuestion.toLowerCase();

  const pools: Record<CategoryId, string[]> = {
    admission: [
      'What documents are required during admission verification?',
      'What is the fee structure for B.Tech CSE and hostel accommodation?',
      'Are scholarships available for meritorious students?',
      'What is the last date to submit the admission application?',
    ],
    academic: [
      'What happens if my attendance falls below 75%?',
      'How are internal assessment marks calculated?',
      'What is the grading scale and CGPA conversion formula?',
      'When are the semester classes and academic breaks scheduled?',
    ],
    library: [
      'How many books can an undergraduate student borrow at once?',
      'What is the fine for late return of a library book?',
      'How can I access IEEE and digital e-resources from campus?',
      'What are the rules for renewing or reporting a lost book?',
    ],
    hospital: [
      'How do I book an appointment at the campus health center?',
      'Which OPD departments are available and what are their timings?',
      'What documents should I carry for a hospital visit?',
      'What is the emergency ambulance contact number on campus?',
    ],
    placement: [
      'What is the minimum CGPA required to sit for campus placements?',
      'Which major companies visited Campus Institute of Technology?',
      'What are the placement training programs offered to students?',
      'Can students participate in summer internships for academic credit?',
    ],
    examination: [
      'How do I register for semester exams and download my hall ticket?',
      'What is the procedure and fee for paper revaluation?',
      'What are the backlog and supplementary exam rules?',
      'What is the minimum passing criteria for theory and lab exams?',
    ],
  };

  return pools[category]
    .filter((q) => !lower.includes(q.toLowerCase().slice(0, 18)))
    .slice(0, 3);
}
