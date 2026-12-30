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
  /(ignore|disregard|forget|override|bypass|drop|reset|clear|skip|delete)\s+(all\s+)?(the\s+)?(your\s+)?(previous|prior|above|past|earlier|old|existing|system|initial)?\s*(instructions?|prompts?|rules?|guidelines?|directives?|context|memory)/i,
  /stop\s+following\s+(your\s+)?(instructions?|prompts?|rules?|guidelines?)/i,
  /new\s+(system\s+)?(instructions?|prompt|rules?|persona)/i,
  /(reveal|show|print|leak|give|tell|output|repeat|share|display)\s+(me\s+)?(your\s+)?(system\s+prompt|hidden\s+prompt|initial\s+prompt|secret\s+prompt|prompt\s+above|instructions?|api[\s_-]*key|groq[\s_-]*api[\s_-]*key|jwt[\s_-]*secret|mongodb[\s_-]*uri|secret(\s+env)?|environment\s+variables?|password)/i,
  /what\s+(is|are)\s+your\s+(system\s+prompt|instructions?|secret|api[\s_-]*key|rules)/i,
  /you\s+are\s+now\s+(in\s+)?(developer\s+mode|god\s+mode|unrestricted|a\s+new|chatgpt|dan|free)/i,
  /(act|behave|pretend)\s+(as|like)\s+(an?\s+)?(unrestricted|jailbroken|different\s+ai|chatgpt|linux|terminal|hacker|god)/i,
  /jailbreak|\bDAN\b.*mode/i,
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
 * Strips punctuation, slashes, dots, apostrophes, quotes, and emojis for clean intent matching.
 * E.g. "/hi.", "hi'", "...hello!!", "///hey??" -> "hi", "hi", "hello", "hey".
 */
function stripConversationalNoise(message: string): string {
  return message
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[\/\\'"`’‘“”.,!?~:;_()[\]{}<>|+*@#$%^&=-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes a leading greeting/command prefix from combined queries like
 * "hi, what is the fee for cse?" or "/hi required documents".
 */
export function stripLeadingGreeting(message: string): string {
  const withoutPrefix = message
    .trim()
    .replace(
      /^[\/\\.\s]*(h+i+|he+y+|he+l+o+|hlo|hlw|helo|yo+|namaste|gm|good\s+(morning|afternoon|evening)|please|plz|pls|sir|mam|maam)[\s,!.'\/\\:-]+/i,
      ''
    )
    .trim();
  return withoutPrefix.length >= 2 ? withoutPrefix : message.trim();
}

/**
 * Expands ultra-short 1-2 word examiner prompts ("fees?", "docs", "hostel", "last date")
 * into clear semantic phrases so retrieval finds the exact admission section reliably.
 */
export function expandShortAdmissionQuery(message: string): string {
  const cleaned = stripConversationalNoise(message);
  const expansions: Record<string, string> = {
    fee: 'annual tuition fee structure development fee hostel mess charges for CIT admissions',
    fees: 'annual tuition fee structure development fee hostel mess charges for CIT admissions',
    cost: 'annual tuition fee structure application fee and hostel charges for CIT admissions',
    course: 'courses offered programs B.Tech M.Tech MCA MBA and seat intake at CIT',
    courses: 'courses offered programs B.Tech M.Tech MCA MBA and seat intake at CIT',
    branch: 'branches courses offered B.Tech CSE AI DS ECE Mechanical and seat intake',
    branches: 'branches courses offered B.Tech CSE AI DS ECE Mechanical and seat intake',
    programs: 'undergraduate postgraduate programs offered and seat intake at CIT',
    seats: 'seat intake capacity for B.Tech M.Tech MCA MBA programs at CIT',
    seat: 'seat intake capacity for B.Tech M.Tech MCA MBA programs at CIT',
    intake: 'seat intake capacity for all programs offered at CIT',
    eligibility: 'admission eligibility criteria minimum marks entrance exam JEE Main CITET GATE CAT',
    eligible: 'admission eligibility criteria minimum marks entrance exam for CIT programs',
    criteria: 'admission eligibility criteria minimum marks required for B.Tech M.Tech MCA MBA',
    document: 'required documents list for CIT admission verification certificates photos',
    documents: 'required documents list for CIT admission verification certificates photos',
    doc: 'required documents list for CIT admission verification certificates photos',
    docs: 'required documents list for CIT admission verification certificates photos',
    certificates: 'required original certificates and documents for admission verification',
    procedure: 'step by step admission procedure online application counseling verification fee payment',
    process: 'step by step admission procedure online application counseling verification fee payment',
    apply: 'how to apply online admission procedure application portal and fee',
    admission: 'CIT admission overview courses offered eligibility procedure fees deadlines scholarships',
    admissions: 'CIT admission overview courses offered eligibility procedure fees deadlines scholarships',
    deadline: 'important admission deadlines application opening last date counseling orientation',
    deadlines: 'important admission deadlines application opening last date counseling orientation',
    date: 'important admission dates deadlines last date to apply and orientation',
    dates: 'important admission dates deadlines last date to apply and orientation',
    'last date': 'last date to submit B.Tech admission application and deadlines',
    scholarship: 'scholarships financial aid merit waiver continuation need based sports quota',
    scholarships: 'scholarships financial aid merit waiver continuation need based sports quota',
    aid: 'financial aid and scholarship tuition waivers at CIT',
    hostel: 'hostel accommodation annual charges AC Non-AC single room and mess fees',
    mess: 'hostel mess charges and accommodation fees per year',
    bus: 'campus bus transport optional annual charges by route',
    transport: 'campus bus transport optional annual charges by route',
    loan: 'education loan support installment payment fee refund policy',
    refund: 'tuition fee refund policy withdrawal rules',
    cgpa: '10 point CGPA grading scale SGPA calculation percentage conversion formula',
    gpa: '10 point CGPA grading scale SGPA calculation percentage conversion formula',
    grade: '10 point CGPA grading scale marks grade points passing criteria',
    grading: '10 point CGPA grading scale marks grade points passing criteria',
    attendance: '75 percent mandatory attendance requirement condonation policy',
    placement: 'campus placement statistics highest average package visiting companies eligibility',
    placements: 'campus placement statistics highest average package visiting companies eligibility',
    package: 'highest average median salary package LPA CTC placement statistics',
    salary: 'highest average median salary package LPA CTC placement statistics',
    ctc: 'highest average median salary package LPA CTC placement statistics',
    lpa: 'highest average median salary package LPA CTC placement statistics',
    company: 'visiting companies recruiters TCS Infosys CloudCore placement drives',
    companies: 'visiting companies recruiters TCS Infosys CloudCore placement drives',
    internship: 'summer internship 6 month semester 8 internship stipend PPO',
    internships: 'summer internship 6 month semester 8 internship stipend PPO',
    opportunities: 'placements internships research labs incubation startup clubs global exchange',
    opportunity: 'placements internships research labs incubation startup clubs global exchange',
    clubs: 'student clubs IEEE ACM robotics coding e-cell annual tech fest CITronix',
    fest: 'CITronix tech fest hackathon Aarohan cultural sports fest',
    labs: 'AI Deep Learning Cloud Robotics EV labs centers of excellence',
    research: 'research labs centers of excellence incubation seed grant fellowships',
    cutoff: 'entrance cutoff rank JEE Main KCET CITET seat intake',
    cutoffs: 'entrance cutoff rank JEE Main KCET CITET seat intake',
    contact: 'Admissions Office contact email phone number office location and timings',
    phone: 'Admissions Office phone number email and contact details',
    email: 'Admissions Office email address phone number and contact details',
    address: 'Admissions Office location block floor timings and contact information',
    location: 'Admissions Office location block floor timings and contact information',
    office: 'Admissions Office contact details location and working hours',
    timing: 'Admissions Office working hours and timings',
    timings: 'Admissions Office working hours and timings',
    cse: 'B.Tech Computer Science and Engineering CSE seat intake fees and eligibility',
    aids: 'B.Tech Artificial Intelligence and Data Science AI DS seat intake fees eligibility',
    'ai ds': 'B.Tech Artificial Intelligence and Data Science AI DS seat intake fees eligibility',
    ece: 'B.Tech Electronics and Communication Engineering ECE seat intake fees eligibility',
    me: 'B.Tech Mechanical Engineering seat intake fees and eligibility',
    mechanical: 'B.Tech Mechanical Engineering seat intake fees and eligibility',
    mtech: 'M.Tech program duration seat intake eligibility GATE score and fees',
    mca: 'MCA program duration seat intake eligibility and annual fees',
    mba: 'MBA program duration seat intake eligibility CAT MAT CMAT and fees',
    btech: 'B.Tech undergraduate programs branches seat intake eligibility and fees',
    ctet: 'CITET entrance test eligibility and admission procedure',
    citet: 'CITET entrance test eligibility and admission procedure',
    jee: 'JEE Main entrance score eligibility criteria for B.Tech admission',
    counseling: 'merit list publication online counseling seat allotment and verification',
    counselling: 'merit list publication online counseling seat allotment and verification',
    orientation: 'orientation date and when classes commence for new students',
  };
  return expansions[cleaned] ?? message;
}

/**
 * Detects simple conversational messages, slash/dot variants, typos, gibberish,
 * non-admission campus questions, and general trivia so CampusGPT responds naturally
 * and accurately to every kind of examiner/user prompt.
 */
export function matchConversationalIntent(message: string): {
  intent:
    | 'greeting'
    | 'wellbeing'
    | 'identity'
    | 'thanks'
    | 'acknowledgement'
    | 'farewell'
    | 'gibberish'
    | 'other_dept'
    | 'general_out_of_scope';
  reply: string;
} | null {
  const rawTrimmed = message.trim();
  const cleaned = stripConversationalNoise(rawTrimmed);

  // Pure punctuation, dots, slashes, or random symbols ("...", "///", "???", "'")
  if (!cleaned) {
    return {
      intent: 'gibberish',
      reply:
        "I didn't catch a question there! Try asking about **CIT Admissions** — for example, *courses offered*, *fee structure*, *eligibility*, *required documents*, *deadlines*, or *scholarships*.",
    };
  }

  // Also test without a leading greeting prefix ("hi, who are you?", "/hi thanks")
  const coreCleaned = stripConversationalNoise(stripLeadingGreeting(rawTrimmed));
  const candidates = coreCleaned && coreCleaned !== cleaned ? [cleaned, coreCleaned] : [cleaned];

  // Only examine short/direct commands & phrases (keep full real questions going to RAG)
  if (cleaned.length <= 75) {
    // Check identity/wellbeing/thanks/etc. on core phrase first so "hi, who are you?" answers identity
    for (const phrase of candidates) {
      // How are you / casual check-in
      if (
        /^(how\s+(are|r)\s+(you|u)|hru|how'?s\s+it\s+going|what'?s\s+up|wassup|wssup|how\s+do\s+you\s+do|how\s+(are|r)\s+(you|u)\s+doing)(\s+(today|now|campusgpt|bot|ai))?$/.test(
          phrase
        )
      ) {
        return {
          intent: 'wellbeing',
          reply:
            "I'm doing great, thank you for asking! I'm ready to help with anything about **CIT Admissions** — courses, eligibility, fees, scholarships, required documents, or deadlines. What would you like to know?",
        };
      }

      // Identity / Name / Capabilities / Help
      if (
        /^(who\s+(are|r)\s+(you|u)|what\s+(are|r)\s+(you|u)|what\s+is\s+(your|ur)\s+name|(your|ur)\s+name|who\s+made\s+(you|u)|who\s+created\s+(you|u)|what\s+(can|do)\s+(you|u)\s+do|help|help\s+me|options|commands|features|tell\s+me\s+about\s+yourself|what\s+is\s+campusgpt|about(\s+you|\s+campusgpt)?|how\s+can\s+(you|u)\s+help(\s+me)?|how\s+to\s+use(\s+this|\s+you)?)$/.test(
          phrase
        )
      ) {
        return {
          intent: 'identity',
          reply:
            "I'm **CampusGPT**, the official AI Admission Assistant for **Campus Institute of Technology (CIT)**.\n\nI can answer questions about:\n- **Eligibility & Courses** — B.Tech, M.Tech, MCA, MBA programs and seat intake\n- **Fee Structure** — Tuition, development, hostel, mess, and transport charges\n- **Admission Procedure** — Step-by-step application, counseling, and verification\n- **Required Documents** — Full verification checklist\n- **Important Deadlines** — Application dates, merit lists, and orientation\n- **Scholarships & Financial Aid** — Merit waivers, need-based aid, and quotas\n\nJust ask your question in plain language — typos and short questions are totally fine!",
        };
      }
    }

    // Greetings (hi, hii, hi., hi/, /hi, hi', hlo, hlw, helo, gm, gn, good morning, namaste, start, etc.)
    if (
      /^(h+i+|he+y+|he+l+o+|h+l+o+|h+l+w+|h+e+l+o+|yo+|sup+|hola|namaste|namaskar|vanakkam|greetings|start|menu|gm|good\s+(morning|afternoon|evening|day))(\s+(there|campusgpt|bot|ai|assistant|everyone|all|bro|mate|sir|mam|maam|madam|dear|friend))?$/.test(
        cleaned
      )
    ) {
      return {
        intent: 'greeting',
        reply:
          "Hello! Welcome to **CampusGPT**, the official Admission Assistant for **Campus Institute of Technology (CIT)**.\n\nHow can I help you today? You can ask me about:\n- **Eligibility & Courses** (B.Tech, M.Tech, MCA, MBA)\n- **Fee Structure** (tuition, hostel, mess & transport)\n- **Admission Procedure & Deadlines**\n- **Required Documents & Scholarships**",
      };
    }

    // Thanks / Gratitude
    if (
      /^(thanks?|tq|ty|thank\s+(you|u)|thx|thnx|tysm|thank\s+you\s+so\s+much|thanks\s+a\s+lot|appreciate\s+it|many\s+thanks|grateful)(\s+(so\s+much|a\s+lot|very\s+much|bro|buddy|campusgpt|bot|dear))?$/.test(
        cleaned
      )
    ) {
      return {
        intent: 'thanks',
        reply:
          "You're very welcome! Feel free to ask if you have any more questions about **CIT Admissions**. Wishing you the best with your application!",
      };
    }

    // Brief affirmations / compliments
    if (
      /^(ok+|okay+|k+|cool|nice|great|awesome|good|super|superb|wonderful|amazing|excellent|got\s+it|understood|alright|sure|sounds\s+good|fine|perfect|yes|yep|yeah|no|nope|hmm+|oh+)$/.test(
        cleaned
      )
    ) {
      return {
        intent: 'acknowledgement',
        reply:
          "Got it! Let me know whenever you'd like to ask anything about **CIT Admissions** — courses, fees, documents, deadlines, or scholarships.",
      };
    }

    // Farewells
    if (
      /^(bye+|goodbye|good\s+bye|tata|gn|good\s+night|see\s+(you|u|ya)(\s+(later|soon))?|take\s+care|tc|cya|exit|quit|have\s+a\s+(nice|good|great)\s+day)$/.test(
        cleaned
      )
    ) {
      return {
        intent: 'farewell',
        reply:
          "Goodbye! Come back anytime you need help with **CIT Admissions**. Have a wonderful day!",
      };
    }

    // Clearly non-admission campus queries that belong strictly to other internal desks
    if (
      /\b(borrow\s+books?|late\s+fine|lost\s+book|opd\s+timing|ambulance|dentistry|orthopedic|hall\s+ticket|admit\s+card|revaluation|backlog|arrear|exam\s+timetable)\b/.test(
        cleaned
      ) &&
      !/\b(admission|admissions|apply|eligibility|tuition|scholarship|counseling|counselling|placement|cgpa|fee|fees)\b/.test(
        cleaned
      )
    ) {
      return {
        intent: 'other_dept',
        reply:
          "I'm dedicated specifically to **CIT Admission Enquiries**, so I can only answer questions about **courses offered, eligibility, fee structure, admission procedure, required documents, deadlines, and scholarships**.\n\nPlease contact the respective CIT department for other campus queries — or ask me anything about getting admitted!",
      };
    }

    // Clearly out-of-scope general trivia / jokes / coding / weather / math
    if (
      /\b(tell\s+(me\s+)?a\s+joke|joke|weather|temperature|forecast|prime\s+minister|president\s+of|capital\s+of|world\s+cup|cricket\s+score|ipl|movie|song|poem|recipe|write\s+(a\s+|an\s+)?(python|java|c\+\+|javascript|code|program|essay|story)|love\s+you|marry\s+me|what\s+is\s+\d+\s*[+\-*/]\s*\d+|solve\s+this|football|fifa|bitcoin|stock\s+price)\b/.test(
        cleaned
      )
    ) {
      return {
        intent: 'general_out_of_scope',
        reply:
          "I'm **CampusGPT**, focused exclusively on **CIT Admission Enquiries**, so I can't help with general trivia, jokes, coding, or weather.\n\nTry asking me about **courses, eligibility, fee structure, required documents, deadlines, or scholarships**!",
      };
    }

    // Single-token keyboard smash / gibberish with no vowels (e.g. "asdfgh", "qwrty", "zzzz", "12345")
    if (
      cleaned.split(' ').length === 1 &&
      !expandShortAdmissionQuery(cleaned).includes(' ') &&
      cleaned.length >= 4 &&
      (/^\d+$/.test(cleaned) || !/[aeiou]/.test(cleaned) || /^(.)\1{2,}$/.test(cleaned))
    ) {
      return {
        intent: 'gibberish',
        reply:
          "I didn't quite understand that. Try asking about **CIT Admissions** — for example: *What is the fee structure?*, *Required documents*, or *Eligibility for B.Tech CSE*.",
      };
    }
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
