'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CalendarClock,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  IndianRupee,
  type LucideIcon,
} from 'lucide-react';

interface QuickPrompt {
  id: string;
  label: string;
  question: string;
  icon: LucideIcon;
}

const QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'eligibility',
    label: 'Eligibility & Courses',
    question: 'What courses are offered and what is the eligibility for B.Tech admission?',
    icon: GraduationCap,
  },
  {
    id: 'fees',
    label: 'Fee Structure',
    question: 'What is the annual fee structure for B.Tech CSE and hostel accommodation?',
    icon: IndianRupee,
  },
  {
    id: 'procedure',
    label: 'Admission Procedure',
    question: 'What is the step-by-step admission procedure at CIT?',
    icon: ClipboardList,
  },
  {
    id: 'documents',
    label: 'Required Documents',
    question: 'What documents are required during admission verification?',
    icon: FileCheck2,
  },
  {
    id: 'deadlines',
    label: 'Deadlines',
    question: 'What are the important admission deadlines and when do classes start?',
    icon: CalendarClock,
  },
  {
    id: 'scholarships',
    label: 'Scholarships',
    question: 'What scholarships and tuition waivers are available for new students?',
    icon: Award,
  },
];

interface WelcomeScreenProps {
  onSubmitExample: (question: string) => void;
}

export function WelcomeScreen({ onSubmitExample }: WelcomeScreenProps) {
  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center px-5 py-10">
      {/* Full-viewport seamless ambient glow — no clipping box, no seam */}
      <div aria-hidden="true" className="hero-glow-stage">
        <div className="hero-glow-cloud-a" />
        <div className="hero-glow-cloud-b" />
      </div>

      {/* Editorial Headline */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-4xl text-center"
      >
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Campus Institute of Technology &bull; Admissions
        </p>
        <h1 className="platinum-text pb-2 text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-[46px] sm:leading-[1.2]">
          How can we guide your admission?
        </h1>
        <p className="mx-auto mt-3.5 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
          Ask CampusGPT anything about CIT courses, eligibility, fees, documents, deadlines, or
          scholarships.
        </p>
      </motion.div>

      {/* Sleek Frosted Glass Prompt Pills */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-2.5"
      >
        {QUICK_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSubmitExample(item.question)}
              className="glow-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium leading-none text-foreground/90 active:scale-[0.97]"
            >
              <Icon className="h-3.5 w-3.5 opacity-80" strokeWidth={1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </motion.div>
    </div>
  );
}
