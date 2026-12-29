import { type CategoryId } from '../config/constants.js';
import { normalizeQueryForSearch } from '../utils/text.js';

const CATEGORY_KEYWORDS: Record<CategoryId, Array<{ term: string; weight: number }>> = {
  admission: [
    { term: 'admission', weight: 4 },
    { term: 'admissions', weight: 4 },
    { term: 'eligibility', weight: 2.5 },
    { term: 'fee', weight: 3 },
    { term: 'fees', weight: 3 },
    { term: 'tuition', weight: 3 },
    { term: 'scholarship', weight: 3.5 },
    { term: 'course', weight: 2 },
    { term: 'courses', weight: 2 },
    { term: 'b.tech', weight: 2.5 },
    { term: 'btech', weight: 2.5 },
    { term: 'm.tech', weight: 2.5 },
    { term: 'mba', weight: 2 },
    { term: 'mca', weight: 2 },
    { term: 'apply', weight: 2 },
    { term: 'application', weight: 2 },
    { term: 'seat', weight: 2 },
    { term: 'intake', weight: 2.5 },
    { term: 'counseling', weight: 3 },
    { term: 'counselling', weight: 3 },
    { term: 'deadline', weight: 2 },
    { term: 'required documents', weight: 3 },
    { term: 'documents needed', weight: 2.5 },
    { term: 'hostel fee', weight: 2.5 },
    { term: 'transfer certificate', weight: 2.5 },
  ],
  academic: [
    { term: 'syllabus', weight: 4 },
    { term: 'attendance', weight: 4 },
    { term: 'subject', weight: 2.5 },
    { term: 'subjects', weight: 2.5 },
    { term: 'curriculum', weight: 3.5 },
    { term: 'semester', weight: 2 },
    { term: 'academic calendar', weight: 4 },
    { term: 'academic regulation', weight: 4 },
    { term: 'regulations', weight: 2.5 },
    { term: 'credit', weight: 2.5 },
    { term: 'credits', weight: 2.5 },
    { term: 'cgpa', weight: 2.5 },
    { term: 'sgpa', weight: 2.5 },
    { term: 'internal assessment', weight: 3.5 },
    { term: 'class schedule', weight: 3.5 },
    { term: 'detained', weight: 3 },
    { term: 'condonation', weight: 3.5 },
    { term: 'medical leave', weight: 2 },
    { term: 'grading', weight: 2.5 },
    { term: 'lab', weight: 1.5 },
    { term: 'lecture', weight: 2 },
  ],
  library: [
    { term: 'library', weight: 4.5 },
    { term: 'book', weight: 3 },
    { term: 'books', weight: 3 },
    { term: 'borrow', weight: 3.5 },
    { term: 'borrowing', weight: 3.5 },
    { term: 'fine', weight: 3.5 },
    { term: 'late return', weight: 4 },
    { term: 'renew', weight: 3 },
    { term: 'journal', weight: 2.5 },
    { term: 'ieee', weight: 2.5 },
    { term: 'e-book', weight: 3 },
    { term: 'ebook', weight: 3 },
    { term: 'digital resource', weight: 3.5 },
    { term: 'membership', weight: 2.5 },
    { term: 'reading room', weight: 3.5 },
    { term: 'issue book', weight: 3.5 },
    { term: 'reference book', weight: 3 },
    { term: 'librarian', weight: 3.5 },
    { term: 'lost book', weight: 3.5 },
    { term: 'isbn', weight: 3 },
  ],
  hospital: [
    { term: 'hospital', weight: 4.5 },
    { term: 'opd', weight: 4.5 },
    { term: 'doctor', weight: 3 },
    { term: 'appointment', weight: 4 },
    { term: 'clinic', weight: 3.5 },
    { term: 'health center', weight: 4 },
    { term: 'ambulance', weight: 4 },
    { term: 'pharmacy', weight: 3.5 },
    { term: 'dental', weight: 3.5 },
    { term: 'orthopedic', weight: 3.5 },
    { term: 'physician', weight: 3.5 },
    { term: 'emergency ward', weight: 4 },
    { term: 'patient', weight: 2.5 },
    { term: 'medical certificate', weight: 3 },
    { term: 'consultation', weight: 3 },
    { term: 'health insurance', weight: 3 },
    { term: 'fever', weight: 2.5 },
    { term: 'headache', weight: 2.5 },
    { term: 'medicine', weight: 2.5 },
    { term: 'diagnose', weight: 3 },
  ],
  placement: [
    { term: 'placement', weight: 4.5 },
    { term: 'placements', weight: 4.5 },
    { term: 'company', weight: 2.5 },
    { term: 'companies', weight: 2.5 },
    { term: 'recruiter', weight: 3.5 },
    { term: 'recruiters', weight: 3.5 },
    { term: 'recruitment', weight: 3.5 },
    { term: 'package', weight: 3.5 },
    { term: 'ctc', weight: 3.5 },
    { term: 'lpa', weight: 3.5 },
    { term: 'salary', weight: 3 },
    { term: 'internship', weight: 4 },
    { term: 'internships', weight: 4 },
    { term: 'interview', weight: 2.5 },
    { term: 'aptitude', weight: 3 },
    { term: 'training', weight: 2.5 },
    { term: 'tpo', weight: 3.5 },
    { term: 'campus drive', weight: 4 },
    { term: 'offer letter', weight: 3 },
    { term: 'dream offer', weight: 3.5 },
    { term: 'resume', weight: 2.5 },
    { term: 'tcs', weight: 3 },
    { term: 'infosys', weight: 3 },
  ],
  examination: [
    { term: 'exam', weight: 4 },
    { term: 'exams', weight: 4 },
    { term: 'examination', weight: 4 },
    { term: 'hall ticket', weight: 4.5 },
    { term: 'admit card', weight: 4 },
    { term: 'timetable', weight: 3.5 },
    { term: 'backlog', weight: 4.5 },
    { term: 'arrear', weight: 4 },
    { term: 'revaluation', weight: 4.5 },
    { term: 'rechecking', weight: 4 },
    { term: 'result', weight: 3 },
    { term: 'results', weight: 3 },
    { term: 'passing criteria', weight: 4 },
    { term: 'pass mark', weight: 3.5 },
    { term: 'internal marks', weight: 3.5 },
    { term: 'malpractice', weight: 4 },
    { term: 'supplementary', weight: 4 },
    { term: 'exam registration', weight: 4.5 },
    { term: 'grade sheet', weight: 3.5 },
    { term: 'transcript', weight: 3.5 },
    { term: 'grace mark', weight: 3.5 },
  ],
};

export interface CategoryDetectionResult {
  category: CategoryId;
  confidence: number;
  source: 'auto' | 'memory';
  scores: Record<CategoryId, number>;
}

/**
 * Automatically detects the most likely chatbot category from a user's question,
 * using typo normalization and falling back to the active conversation category
 * for ambiguous follow-ups like "What documents do I need?" or "And the fee?".
 */
export function detectCategory(
  query: string,
  previousCategory?: CategoryId | null
): CategoryDetectionResult {
  const normalized = normalizeQueryForSearch(query).toLowerCase();
  const scores: Record<CategoryId, number> = {
    admission: 0,
    academic: 0,
    library: 0,
    hospital: 0,
    placement: 0,
    examination: 0,
  };

  for (const [cat, entries] of Object.entries(CATEGORY_KEYWORDS) as Array<
    [CategoryId, Array<{ term: string; weight: number }>]
  >) {
    for (const { term, weight } of entries) {
      if (term.includes(' ')) {
        if (normalized.includes(term)) {
          scores[cat] += weight;
        }
      } else {
        const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (regex.test(normalized)) {
          scores[cat] += weight;
        }
      }
    }
  }

  let bestCategory: CategoryId = previousCategory ?? 'admission';
  let bestScore = 0;
  let totalScore = 0;

  for (const [cat, score] of Object.entries(scores) as Array<[CategoryId, number]>) {
    totalScore += score;
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  // If no strong keyword matched, inherit conversation memory category if available
  if (bestScore === 0 && previousCategory) {
    return {
      category: previousCategory,
      confidence: 0.4,
      source: 'memory',
      scores,
    };
  }

  // Slight tie-breaker preference for conversation memory on ambiguous short follow-ups
  if (previousCategory && scores[previousCategory] > 0 && bestScore - scores[previousCategory] <= 1.5 && normalized.split(' ').length <= 7) {
    return {
      category: previousCategory,
      confidence: Number((scores[previousCategory] / Math.max(totalScore, 1)).toFixed(2)),
      source: 'memory',
      scores,
    };
  }

  const confidence = totalScore > 0 ? Number((bestScore / totalScore).toFixed(2)) : 0.25;

  return {
    category: bestCategory,
    confidence,
    source: 'auto',
    scores,
  };
}
