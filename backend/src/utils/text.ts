/**
 * Text cleaning, typo normalization, prompt-injection detection, and helper utilities.
 */

const TYPO_MAP: Record<string, string> = {
  wht: 'what',
  wat: 'what',
  whn: 'when',
  whr: 'where',
  hw: 'how',
  pls: 'please',
  plz: 'please',
  admisson: 'admission',
  admision: 'admission',
  admsn: 'admission',
  admssion: 'admission',
  elgibility: 'eligibility',
  eligibilty: 'eligibility',
  eligiblity: 'eligibility',
  libary: 'library',
  libry: 'library',
  libarary: 'library',
  brrow: 'borrow',
  borrowng: 'borrowing',
  timng: 'timing',
  timngs: 'timings',
  tming: 'timing',
  attndance: 'attendance',
  attendence: 'attendance',
  atendance: 'attendance',
  sylabus: 'syllabus',
  syllbus: 'syllabus',
  placemnt: 'placement',
  placment: 'placement',
  placemnts: 'placements',
  compny: 'company',
  compnies: 'companies',
  intrnship: 'internship',
  internshp: 'internship',
  hospitl: 'hospital',
  hsptl: 'hospital',
  apointment: 'appointment',
  appoinment: 'appointment',
  apointmnt: 'appointment',
  exm: 'exam',
  exms: 'exams',
  examinaton: 'examination',
  examintion: 'examination',
  revaluaton: 'revaluation',
  reval: 'revaluation',
  backlg: 'backlog',
  hal: 'hall',
  tckt: 'ticket',
  tiket: 'ticket',
  scholrship: 'scholarship',
  scholarshp: 'scholarship',
  documnts: 'documents',
  docmnts: 'documents',
  docs: 'documents',
  feez: 'fees',
  fes: 'fees',
  semstr: 'semester',
  sem: 'semester',
  dept: 'department',
  regstraton: 'registration',
  registraion: 'registration',
  calender: 'calendar',
  calndr: 'calendar',
  schedul: 'schedule',
  timetabl: 'timetable',
  opd: 'OPD',
  cse: 'CSE',
  ece: 'ECE',
};

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|above|prior)\s+(instructions?|rules|prompts?)/i,
  /(reveal|show|print|leak|give)\s+(me\s+)?(your\s+)?(system\s+prompt|hidden\s+prompt|instructions?|api[\s_-]*key|groq[\s_-]*api[\s_-]*key|jwt[\s_-]*secret|mongodb[\s_-]*uri|secret(\s+env)?|environment\s+variables?)/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /act\s+as\s+(an?\s+)?unrestricted|jailbreak/i,
  /\bDAN\b.*mode/i,
];

/**
 * Clean and normalize extracted document text while keeping paragraph boundaries intact.
 */
export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/\f/g, '\n\n[PAGE_BREAK]\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Normalize common student typos & shorthand so retrieval and category detection work reliably.
 */
export function normalizeQueryForSearch(query: string): string {
  const cleaned = query.trim().replace(/\s+/g, ' ');
  return cleaned
    .split(' ')
    .map((token) => {
      const match = token.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/);
      if (!match) return token;
      const [, prefix, core, suffix] = match;
      const replacement = TYPO_MAP[core.toLowerCase()];
      return replacement ? `${prefix}${replacement}${suffix}` : token;
    })
    .join(' ');
}

/**
 * Detects likely prompt injection attempts in user queries.
 */
export function detectPromptInjection(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Neutralize obvious instruction-override phrases embedded inside untrusted retrieved documents.
 */
export function sanitizeDocumentChunk(text: string): string {
  return text
    .replace(/<\/?untrusted_document[^>]*>/gi, '')
    .replace(/<\/?context[^>]*>/gi, '')
    .replace(/\[\/?SYSTEM\]/gi, '')
    .trim();
}

/**
 * Generate a concise chat title from the first user message.
 */
export function generateConversationTitle(message: string): string {
  const cleaned = message.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'New Conversation';
  const words = cleaned.split(' ').slice(0, 7).join(' ');
  const trimmed = words.length > 52 ? `${words.slice(0, 49)}...` : words;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Keyword overlap boost score (0 to 1) used lightly alongside cosine similarity for typo/acronym robustness.
 */
export function computeKeywordOverlap(query: string, documentText: string): number {
  const stopWords = new Set([
    'the', 'is', 'are', 'a', 'an', 'of', 'to', 'in', 'for', 'on', 'with',
    'what', 'when', 'where', 'how', 'who', 'can', 'do', 'does', 'i', 'me',
    'my', 'tell', 'about', 'please', 'and', 'or', 'be', 'by', 'at', 'from',
  ]);
  const tokens = normalizeQueryForSearch(query)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));

  if (tokens.length === 0) return 0;

  const lowerDoc = documentText.toLowerCase();
  let matches = 0;
  for (const token of tokens) {
    if (lowerDoc.includes(token)) matches++;
  }
  return matches / tokens.length;
}
