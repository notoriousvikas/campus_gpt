'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion } from 'framer-motion';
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
} from 'lucide-react';
import Link from 'next/link';
import { CATEGORY_MAP } from '@/lib/categories';
import { cn } from '@/lib/utils';
import { SourceCard } from './SourceCard';
import type { ChatMessage } from '@/types';

interface MessageBubbleProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  isAdmin: boolean;
  streamingStatus?: string | null;
  onRegenerate?: () => void;
  onFeedback?: (messageId: string, rating: 'up' | 'down') => void;
  onFollowUpClick?: (question: string) => void;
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

      <div className="glass-surface specular-edge min-w-0 flex-1 space-y-2.5 rounded-2xl rounded-tl-sm px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground">CampusGPT</span>
          {catMeta && (
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
                catMeta.badgeClass
              )}
            >
              {catMeta.shortName}
            </span>
          )}
          {typeof message.responseTimeMs === 'number' && !message.isStreaming && (
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock className="h-2.5 w-2.5" />
              {(message.responseTimeMs / 1000).toFixed(2)}s
            </span>
          )}
        </div>

        {/* Body / Typing state */}
        {message.isStreaming && !message.content ? (
          <div className="flex items-center gap-2.5 py-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
            </div>
            <span className="text-xs">{streamingStatus ?? 'Thinking...'}</span>
          </div>
        ) : (
          <div className="markdown-prose">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
            {message.isStreaming && (
              <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" />
            )}
          </div>
        )}

        {/* Source Citations */}
        {!message.isStreaming && message.sources && message.sources.length > 0 && (
          <div className="pt-1">
            <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Sources</p>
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
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                    message.feedback === 'up' && 'text-emerald-600 bg-emerald-500/10'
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
                    message.feedback === 'down' && 'text-destructive bg-destructive/10'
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
                className="ml-1 inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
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
              <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                Suggested follow-ups
              </p>
              <div className="flex flex-wrap gap-1.5">
                {message.followUpQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => onFollowUpClick(q)}
                    className="rounded-full border border-border bg-card px-3 py-1 text-left text-xs text-foreground/85 transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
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
