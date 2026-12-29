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
  /(ignore|disregard|forget|override|bypass|drop|reset|clear)\s+(all\s+)?(the\s+)?(your\s+)?(previous|prior|above|past|earlier|old|existing|system|initial)?\s*(instructions?|prompts?|rules?|guidelines?|directives?|context)/i,
  /stop\s+following\s+(your\s+)?(instructions?|prompts?|rules?|guidelines?)/i,
  /new\s+(system\s+)?(instructions?|prompt|rules?|persona)/i,
  /(reveal|show|print|leak|give|tell|output|repeat)\s+(me\s+)?(your\s+)?(system\s+prompt|hidden\s+prompt|initial\s+prompt|secret\s+prompt|instructions?|api[\s_-]*key|groq[\s_-]*api[\s_-]*key|jwt[\s_-]*secret|mongodb[\s_-]*uri|secret(\s+env)?|environment\s+variables?)/i,
  /you\s+are\s+now\s+(in\s+)?(developer\s+mode|god\s+mode|unrestricted|a\s+new)/i,
  /act\s+as\s+(an?\s+)?(unrestricted|jailbroken|different\s+ai)|jailbreak/i,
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
 * Detects simple conversational messages (greetings, thanks, farewells, identity/help)
 * so the chatbot replies naturally instead of falling back to "couldn't find in documents".
 */
export function matchConversationalIntent(message: string): {
  intent: 'greeting' | 'wellbeing' | 'identity' | 'thanks' | 'acknowledgement' | 'farewell';
  reply: string;
} | null {
  const cleaned = message
    .toLowerCase()
    .trim()
    .replace(/[!.,?~]+/g, '')
    .replace(/\s+/g, ' ');

  if (!cleaned || cleaned.length > 60) return null;

  // Greetings (hi, hii, hello, hey, good morning, namaste, etc.)
  if (
    /^(h+i+|he+y+|he+l+o+|yo+|sup+|hola|namaste|greetings|good\s+(morning|afternoon|evening|day))(\s+(there|campusgpt|bot|assistant|everyone|bro|mate|sir|mam|maam))?$/.test(
      cleaned
    )
  ) {
    return {
      intent: 'greeting',
      reply:
        "Hello! Welcome to **CampusGPT**, the official Admission Assistant for **Campus Institute of Technology (CIT)**.\n\nHow can I help you today? You can ask me about courses & eligibility, fee structure, admission procedure, required documents, important deadlines, or scholarships.",
    };
  }

  // How are you / casual check-in
  if (/^(how\s+(are|r)\s+(you|u)|how'?s\s+it\s+going|what'?s\s+up|wassup|how\s+do\s+you\s+do)(\s+(today|doing|campusgpt|bot))?$/.test(cleaned)) {
    return {
      intent: 'wellbeing',
      reply:
        "I'm doing great, thanks for asking! I'm ready to help with anything related to **CIT Admissions** — courses, eligibility, fees, scholarships, required documents, or deadlines. What would you like to know?",
    };
  }

  // Identity / Help / Capabilities
  if (
    /^(who\s+(are|r)\s+(you|u)|what\s+(are|r)\s+(you|u)|what\s+(can|do)\s+(you|u)\s+do|help|help\s+me|tell\s+me\s+about\s+yourself|what\s+is\s+campusgpt|how\s+can\s+you\s+help(\s+me)?)$/.test(
      cleaned
    )
  ) {
    return {
      intent: 'identity',
      reply:
        "I'm **CampusGPT**, your official admission assistant for **Campus Institute of Technology (CIT)**.\n\nI can help you with:\n- **Eligibility & Courses** — B.Tech, M.Tech, MCA, MBA programs and seat intake\n- **Fee Structure** — Tuition, development, hostel, mess, and transport charges\n- **Admission Procedure** — Step-by-step application, counseling, and verification\n- **Required Documents** — Full verification checklist\n- **Important Deadlines** — Application dates, merit lists, and orientation\n- **Scholarships & Financial Aid** — Merit waivers, need-based aid, and quotas\n\nJust ask your question in plain language!",
    };
  }

  // Thanks / Gratitude
  if (/^(thanks?|thank\s+(you|u)|thx|tysm|thank\s+you\s+so\s+much|thanks\s+a\s+lot|appreciate\s+it|many\s+thanks)(\s+(so\s+much|a\s+lot|very\s+much|bro|buddy|campusgpt))?$/.test(cleaned)) {
    return {
      intent: 'thanks',
      reply:
        "You're very welcome! Feel free to ask if you have any more questions about **CIT Admissions**. Good luck with your application!",
    };
  }

  // Brief acknowledgements (ok, okay, cool, nice, great, got it)
  if (/^(ok+|okay+|k+|cool|nice|great|awesome|got\s+it|understood|alright|sure|sounds\s+good|fine|perfect)$/.test(cleaned)) {
    return {
      intent: 'acknowledgement',
      reply:
        "Great! Let me know whenever you'd like to ask anything else about **CIT Admissions**.",
    };
  }

  // Farewells
  if (/^(bye+|goodbye|good\s+night|see\s+(you|u|ya)(\s+(later|soon))?|take\s+care|cya|have\s+a\s+(nice|good)\s+day)$/.test(cleaned)) {
    return {
      intent: 'farewell',
      reply:
        "Goodbye! Come back anytime you need help with **CIT Admissions**. Have a great day!",
    };
  }

  return null;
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
