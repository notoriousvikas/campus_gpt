'use client';

import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  GraduationCap,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  User,
  Clock,
  Activity,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { CATEGORY_MAP } from '@/lib/categories';
import { cn } from '@/lib/utils';
import { SourceCard } from './SourceCard';
import type { ChatMessage, ProcessingStep } from '@/types';

interface MessageBubbleProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  isAdmin: boolean;
  streamingStatus?: string | null;
  onRegenerate?: () => void;
  onFeedback?: (messageId: string, rating: 'up' | 'down') => void;
  onFollowUpClick?: (question: string) => void;
}

function WorkingStepsTimeline({
  steps,
  isStreaming,
  isLatest,
  totalMs,
}: {
  steps: ProcessingStep[];
  isStreaming?: boolean;
  isLatest?: boolean;
  totalMs?: number;
}) {
  const [expanded, setExpanded] = useState(Boolean(isStreaming || isLatest));

  useEffect(() => {
    if (isStreaming) {
      setExpanded(true);
    } else if (!isLatest) {
      setExpanded(false);
    }
  }, [isStreaming, isLatest]);

  if (!steps || steps.length === 0) return null;

  const summaryLabel = isStreaming
    ? steps.find((s) => s.state === 'active')?.label ?? 'Working on your answer...'
    : totalMs
    ? `Completed in ${(totalMs / 1000).toFixed(2)}s · ${steps.length} step${steps.length === 1 ? '' : 's'}`
    : `${steps.length} step${steps.length === 1 ? '' : 's'}`;

  return (
    <div className="mb-2 rounded-xl border border-black/[0.08] bg-black/[0.02] px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.025]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="group flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-foreground/80 transition-colors hover:text-foreground"
        aria-expanded={expanded}
      >
        <span className="flex items-center gap-2">
          {isStreaming ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground/80" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          )}
          <span>{summaryLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
          <span>{expanded ? 'Hide steps' : 'Show steps'}</span>
          <ChevronRight
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-200',
              expanded && 'rotate-90'
            )}
          />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <ol className="mt-1.5 ml-1.5 space-y-2 border-l border-black/12 pl-4 pb-1 dark:border-white/[0.12]">
              {steps.map((step) => (
                <li key={step.id} className="relative flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      'absolute -left-[21.5px] top-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-background',
                      step.state === 'active' && 'ring-2 ring-foreground/20'
                    )}
                  >
                    {step.state === 'active' ? (
                      <span className="h-2 w-2 animate-pulse rounded-full bg-foreground" />
                    ) : step.state === 'warn' ? (
                      <AlertCircle className="h-3 w-3 text-amber-500" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-xs font-medium leading-snug',
                        step.state === 'active'
                          ? 'text-foreground'
                          : 'text-foreground/80'
                      )}
                    >
                      {step.label}
                    </p>
                    {step.detail && (
                      <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                        {step.detail}
                      </p>
                    )}
                  </div>

                  {typeof step.durationMs === 'number' && step.durationMs > 0 && (
                    <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                      {step.durationMs >= 1000
                        ? `${(step.durationMs / 1000).toFixed(2)}s`
                        : `${step.durationMs}ms`}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MessageBubble({
  message,
  isLastAssistant,
  isAdmin,
  streamingStatus,
  onRegenerate,
  onFeedback,
  onFollowUpClick,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="flex justify-end gap-3"
      >
        <div className="max-w-[82%] rounded-2xl rounded-tr-sm border border-[#a7f3a4]/80 bg-gradient-to-br from-[#c3f7c0] to-[#dcfce7] px-4 py-2.5 text-[15px] leading-relaxed text-[#0d2113] shadow-sm dark:border-white/[0.12] dark:bg-foreground dark:bg-none dark:text-background dark:shadow-md sm:max-w-[72%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        <div className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-black/[0.04] text-foreground dark:border-white/[0.14] dark:bg-white/[0.06] sm:flex">
          <User className="h-4 w-4" />
        </div>
      </motion.div>
    );
  }

  const catMeta = message.category ? CATEGORY_MAP[message.category] : null;
  const hasSteps = Boolean(message.steps && message.steps.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex items-start gap-3"
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#143e22]/10 bg-white/75 text-foreground shadow-sm dark:border-white/[0.16] dark:bg-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
        <GraduationCap className="h-4 w-4" />
      </div>

      <div className="glass-surface specular-edge min-w-0 flex-1 space-y-2 rounded-2xl rounded-tl-sm px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground">CampusGPT</span>
          {catMeta && (
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
                catMeta.badgeClass
              )}
            >
              {catMeta.shortName}
            </span>
          )}
          {typeof message.responseTimeMs === 'number' && !message.isStreaming && (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="h-2.5 w-2.5" />
              {(message.responseTimeMs / 1000).toFixed(2)}s
            </span>
          )}
        </div>

        {/* Live & Collapsible Intermediate Processing Steps */}
        {hasSteps && (
          <WorkingStepsTimeline
            steps={message.steps!}
            isStreaming={message.isStreaming}
            isLatest={isLastAssistant}
            totalMs={message.responseTimeMs}
          />
        )}

        {/* Body / Typing state */}
        {message.isStreaming && !message.content ? (
          !hasSteps && (
            <div className="flex items-center gap-2.5 py-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/70 [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/70 [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/70" />
              </div>
              <span className="text-xs">{streamingStatus ?? 'Thinking...'}</span>
            </div>
          )
        ) : (
          <div className="markdown-prose">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ ...props }) => (
                  <a {...props} target="_blank" rel="noopener noreferrer" />
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
            {message.isStreaming && (
              <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-foreground/75 align-middle" />
            )}
          </div>
        )}

        {/* Source Citations */}
        {!message.isStreaming && message.sources && message.sources.length > 0 && (
          <div className="pt-1">
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Sources</p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((src, idx) => (
                <SourceCard
                  key={`${src.documentId}-${src.chunkIndex}-${idx}`}
                  source={src}
                  showScore={isAdmin}
                />
              ))}
            </div>
          </div>
        )}

        {/* Action Toolbar */}
        {!message.isStreaming && message.content && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title="Copy response"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {isLastAssistant && onRegenerate && (
              <button
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title="Regenerate response"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            {onFeedback && !message.id.startsWith('temp-') && (
              <>
                <button
                  onClick={() => onFeedback(message.id, 'up')}
                  className={cn(
                    'rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                    message.feedback === 'up' && 'bg-emerald-500/10 text-emerald-600'
                  )}
                  title="Helpful answer"
                  aria-label="Thumbs up"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onFeedback(message.id, 'down')}
                  className={cn(
                    'rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                    message.feedback === 'down' && 'bg-destructive/10 text-destructive'
                  )}
                  title="Needs improvement"
                  aria-label="Thumbs down"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            {isAdmin && message.retrievalLogId && (
              <Link
                href={`/admin?tab=inspector&log=${message.retrievalLogId}`}
                className="ml-1 inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Activity className="h-3 w-3" />
                <span>Answer Details</span>
              </Link>
            )}
          </div>
        )}

        {/* Suggested Follow-Ups */}
        {!message.isStreaming &&
          isLastAssistant &&
          message.followUpQuestions &&
          message.followUpQuestions.length > 0 &&
          onFollowUpClick && (
            <div className="pt-2">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                Suggested follow-ups
              </p>
              <div className="flex flex-wrap gap-1.5">
                {message.followUpQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => onFollowUpClick(q)}
                    className="rounded-full border border-border bg-card/60 px-3 py-1 text-left text-xs text-foreground/85 transition-colors hover:border-foreground/30 hover:bg-accent hover:text-accent-foreground"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
      </div>
    </motion.div>
  );
}
