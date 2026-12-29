'use client';

import React, { useRef, useEffect, useState } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MessageInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function MessageInput({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled,
}: MessageInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && value.trim() && !disabled) {
        onSend();
      }
    }
  };

  return (
    <div className="relative z-10 px-4 pb-5 pt-2 sm:px-6 sm:pb-6">
      <div className="relative mx-auto w-full max-w-4xl">
        {/* Alive breathing gradient aurora beneath the input box */}
        <div
          aria-hidden="true"
          className={cn(
            'composer-aurora',
            (focused || isStreaming) && 'composer-aurora-active'
          )}
        />

        {/* Floating Frosted Glass Command Composer */}
        <div className="glass-surface specular-edge relative z-10 flex items-end gap-2.5 overflow-hidden rounded-2xl p-2 pl-4 transition-all focus-within:border-black/25 dark:focus-within:border-white/30 dark:focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_26px_60px_-20px_rgba(0,0,0,0.98)]">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Ask about CIT courses, eligibility, fees, documents, deadlines, or scholarships..."
            maxLength={2000}
            disabled={disabled}
            className="max-h-[180px] min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-50"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-background transition-all hover:opacity-90 active:scale-95"
              title="Stop reply"
              aria-label="Stop reply"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={!value.trim() || disabled}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-background shadow-sm transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-50"
              title="Send message"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.25} />
            </button>
          )}
        </div>

        <p className="relative z-10 mt-3 text-center text-xs leading-normal text-muted-foreground/80">
          Answers are sourced from official CIT admission documents. Official college notices take
          priority.
        </p>
      </div>
    </div>
  );
}
