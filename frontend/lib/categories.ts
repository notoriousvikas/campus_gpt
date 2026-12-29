import {
  GraduationCap,
  BookOpen,
  Library,
  Stethoscope,
  Briefcase,
  ClipboardCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryId, CategorySelection } from '@/types';

export interface CategoryUIConfig {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  exampleQuestion: string;
  icon: LucideIcon;
  accentBg: string;
  accentText: string;
  badgeClass: string;
}

export const CATEGORY_CONFIGS: CategoryUIConfig[] = [
  {
    id: 'admission',
    name: 'Admission Enquiry',
    shortName: 'Admissions',
    description: 'Eligibility, courses, fee structure, required documents & scholarships.',
    exampleQuestion: 'What is the admission procedure and fee structure for B.Tech CSE?',
    icon: GraduationCap,
    accentBg: 'bg-blue-500/10 dark:bg-blue-500/15',
    accentText: 'text-blue-600 dark:text-blue-400',
    badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  },
  {
    id: 'academic',
    name: 'Student Academic Information',
    shortName: 'Academics',
    description: 'Syllabus, attendance policy, academic regulations & internal assessment.',
    exampleQuestion: 'What is the minimum attendance requirement for semester exams?',
    icon: BookOpen,
    accentBg: 'bg-indigo-500/10 dark:bg-indigo-500/15',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
  },
  {
    id: 'library',
    name: 'Library Assistance',
    shortName: 'Library',
    description: 'Timings, borrowing limits, book availability, fines & digital resources.',
    exampleQuestion: 'What are the library timings and late return fine per day?',
    icon: Library,
    accentBg: 'bg-violet-500/10 dark:bg-violet-500/15',
    accentText: 'text-violet-600 dark:text-violet-400',
    badgeClass: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20',
  },
  {
    id: 'hospital',
    name: 'Hospital Appointment',
    shortName: 'Hospital',
    description: 'Departments, OPD timings, booking procedure & contacts (admin info only).',
    exampleQuestion: 'What are the OPD timings and how do I book a hospital appointment?',
    icon: Stethoscope,
    accentBg: 'bg-sky-500/10 dark:bg-sky-500/15',
    accentText: 'text-sky-600 dark:text-sky-400',
    badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20',
  },
  {
    id: 'placement',
    name: 'Campus Placements',
    shortName: 'Placements',
    description: 'Eligibility criteria, visiting companies, statistics & internships.',
    exampleQuestion: 'What are the placement eligibility criteria and average package?',
    icon: Briefcase,
    accentBg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  },
  {
    id: 'examination',
    name: 'Examination FAQ',
    shortName: 'Exams',
    description: 'Registration, hall tickets, timetables, backlogs, revaluation & results.',
    exampleQuestion: 'How do I download my hall ticket and apply for revaluation?',
    icon: ClipboardCheck,
    accentBg: 'bg-amber-500/10 dark:bg-amber-500/15',
    accentText: 'text-amber-600 dark:text-amber-400',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryUIConfig> = Object.fromEntries(
  CATEGORY_CONFIGS.map((c) => [c.id, c])
) as Record<CategoryId, CategoryUIConfig>;

export const AUTO_CATEGORY_UI = {
  id: 'auto' as CategorySelection,
  name: 'Auto Detect',
  shortName: 'Auto',
  icon: Sparkles,
};
