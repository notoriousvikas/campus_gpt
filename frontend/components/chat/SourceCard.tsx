'use client';

import React, { useState } from 'react';
import { FileText } from 'lucide-react';
import { Modal } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_MAP } from '@/lib/categories';
import type { MessageSource } from '@/types';

interface SourceCardProps {
  source: MessageSource;
  showScore?: boolean;
}

export function SourceCard({ source, showScore }: SourceCardProps) {
  const [open, setOpen] = useState(false);
  const catMeta = CATEGORY_MAP[source.category];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-black/10 bg-black/[0.03] px-3 py-1.5 text-left text-[11.5px] text-foreground transition-all hover:border-black/25 hover:bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:border-white/25 dark:hover:bg-white/[0.08]"
      >
        <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span className="truncate font-medium text-foreground">{source.documentName}</span>
        {source.pageNumber && (
          <span className="shrink-0 text-muted-foreground">— p.{source.pageNumber}</span>
        )}
        {showScore && typeof source.similarityScore === 'number' && (
          <span className="ml-0.5 shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
            {(source.similarityScore * 100).toFixed(0)}%
          </span>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={source.documentName}
        description={`${catMeta?.name ?? source.category} • ${
          source.pageNumber ? `Page ${source.pageNumber}` : `Section ${source.chunkIndex + 1}`
        }`}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{catMeta?.shortName ?? source.category}</Badge>
            <Badge variant="secondary">Section #{source.chunkIndex + 1}</Badge>
            {showScore && typeof source.similarityScore === 'number' && (
              <Badge variant="success">
                Relevance: {(source.similarityScore * 100).toFixed(1)}%
              </Badge>
            )}
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
            {source.excerpt}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Referenced directly from the official CIT document to support this answer.
          </p>
        </div>
      </Modal>
    </>
  );
}
