'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Database,
  FileSearch,
  Layers,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_MAP } from '@/lib/categories';
import { cn } from '@/lib/utils';
import type { RetrievalLogItem } from '@/types';

interface RagInspectorProps {
  logs: RetrievalLogItem[];
  initialLogId?: string | null;
  filterCategory: string;
  onFilterChange: (cat: string) => void;
}

export function RagInspector({
  logs,
  initialLogId,
}: RagInspectorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialLogId ?? logs[0]?.id ?? null
  );

  const selectedLog = logs.find((l) => l.id === selectedId) ?? logs[0] ?? null;

  const pipelineStages = selectedLog
    ? [
        {
          title: 'Question',
          icon: MessageSquareText,
          metric: selectedLog.categorySource === 'manual' ? 'Selected' : 'Detected',
          detail: CATEGORY_MAP[selectedLog.category]?.shortName ?? selectedLog.category,
          ok: true,
        },
        {
          title: 'Understanding',
          icon: Brain,
          metric: selectedLog.embeddingDimensions > 0 ? 'Analyzed' : 'Filtered',
          detail: selectedLog.categorySource === 'memory' ? 'Follow-up' : 'Direct',
          ok: selectedLog.embeddingDimensions > 0,
        },
        {
          title: 'Document Search',
          icon: Database,
          metric: `${selectedLog.retrievalLatencyMs}ms`,
          detail: CATEGORY_MAP[selectedLog.category]?.shortName ?? selectedLog.category,
          ok: true,
        },
        {
          title: 'Matched Sections',
          icon: FileSearch,
          metric: `${selectedLog.chunkCount} found`,
          detail: selectedLog.sufficientContext ? 'Relevant' : 'Low match',
          ok: selectedLog.sufficientContext,
        },
        {
          title: 'Drafting Reply',
          icon: Sparkles,
          metric: `${selectedLog.generationLatencyMs}ms`,
          detail: selectedLog.modelUsed === 'guardrail' ? 'Protected' : 'Verified',
          ok: selectedLog.modelUsed !== 'guardrail',
        },
        {
          title: 'Final Answer',
          icon: Layers,
          metric: `${selectedLog.totalLatencyMs}ms total`,
          detail: selectedLog.sufficientContext ? 'Supported' : 'Fallback',
          ok: !selectedLog.isUnanswered,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Answer Insights</h2>
          <p className="text-xs text-muted-foreground">
            Review how CampusGPT found supporting admission documents and prepared each answer.
          </p>
        </div>
      </div>

      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No questions recorded yet. Ask a question in the chat workspace to review answer
            details here.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Query List */}
          <Card className="lg:col-span-4 max-h-[680px] overflow-y-auto">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Recent Queries ({logs.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {logs.map((log) => {
                const active = selectedLog?.id === log.id;
                return (
                  <button
                    key={log.id}
                    onClick={() => setSelectedId(log.id)}
                    className={cn(
                      'w-full rounded-lg border p-2.5 text-left transition-all',
                      active
                        ? 'border-primary bg-accent shadow-sm'
                        : 'border-border bg-card hover:bg-muted/60'
                    )}
                  >
                    <p className="line-clamp-2 text-xs font-medium text-foreground">
                      {log.originalQuery}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px]">
                        {CATEGORY_MAP[log.category]?.shortName ?? log.category}
                      </Badge>
                      <Badge
                        variant={
                          log.promptInjectionDetected
                            ? 'destructive'
                            : log.sufficientContext
                            ? 'success'
                            : 'warning'
                        }
                        className="text-[10px]"
                      >
                        {log.promptInjectionDetected
                          ? 'Blocked'
                          : log.sufficientContext
                          ? `${log.chunkCount} sources`
                          : 'No match'}
                      </Badge>
                      <span className="ml-auto text-[10px] text-muted-foreground">
                        {log.totalLatencyMs}ms
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Right Detailed Pipeline Inspector */}
          {selectedLog && (
            <div className="space-y-4 lg:col-span-8">
              {/* Visual Pipeline Diagram */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Answer Journey</CardTitle>
                  <CardDescription>
                    Step-by-step timing and match details for this reply
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-2">
                    {pipelineStages.map((stage, idx) => {
                      const Icon = stage.icon;
                      return (
                        <React.Fragment key={stage.title}>
                          <div
                            className={cn(
                              'flex min-w-[105px] flex-1 flex-col rounded-xl border p-2.5 text-center',
                              stage.ok
                                ? 'border-border bg-muted/40'
                                : 'border-amber-500/40 bg-amber-500/10'
                            )}
                          >
                            <Icon className="mx-auto h-4 w-4 text-primary" />
                            <span className="mt-1 text-[10.5px] font-semibold text-foreground">
                              {stage.title}
                            </span>
                            <span className="text-[11px] font-bold text-primary">
                              {stage.metric}
                            </span>
                            <span className="truncate text-[9.5px] text-muted-foreground">
                              {stage.detail}
                            </span>
                          </div>
                          {idx < pipelineStages.length - 1 && (
                            <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground xl:block" />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Query Metadata */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    Question Summary
                    {selectedLog.promptInjectionDetected && (
                      <Badge variant="destructive">
                        <ShieldAlert className="h-3 w-3" />
                        Unsafe Request Blocked
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="rounded-lg bg-muted/50 p-2.5">
                    <span className="font-semibold text-muted-foreground">Question Asked: </span>
                    <span className="text-foreground">{selectedLog.originalQuery}</span>
                  </div>
                  {selectedLog.normalizedQuery !== selectedLog.originalQuery && (
                    <div className="rounded-lg bg-blue-500/5 border border-blue-500/20 p-2.5">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        Corrected Spelling:{' '}
                      </span>
                      <span>{selectedLog.normalizedQuery}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1">
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Department</p>
                      <p className="font-medium truncate">
                        {CATEGORY_MAP[selectedLog.category]?.shortName ?? selectedLog.category}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Matched Sections</p>
                      <p className="font-medium">{selectedLog.chunkCount}</p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Info Found</p>
                      <p className="font-medium flex items-center gap-1">
                        {selectedLog.sufficientContext ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Yes
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5 text-amber-500" /> No
                          </>
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[10px] text-muted-foreground">Topic Detection</p>
                      <p className="font-medium capitalize">
                        {selectedLog.categorySource === 'memory'
                          ? 'Follow-up'
                          : selectedLog.categorySource}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Retrieved Chunks */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    Matched Document Sections ({selectedLog.retrievedChunks.length})
                  </CardTitle>
                  <CardDescription>
                    Ranked by relevance to the student&apos;s question
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {selectedLog.retrievedChunks.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No matching document sections were found for this question.
                    </p>
                  ) : (
                    selectedLog.retrievedChunks.map((chunk, i) => (
                      <div
                        key={`${chunk.documentId}-${chunk.chunkIndex}-${i}`}
                        className={cn(
                          'rounded-xl border p-3 text-xs',
                          chunk.passedThreshold
                            ? 'border-emerald-500/30 bg-emerald-500/5'
                            : 'border-border bg-muted/30 opacity-80'
                        )}
                      >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              #{i + 1} {chunk.documentName}
                            </span>
                            {chunk.pageNumber && (
                              <Badge variant="outline" className="text-[10px]">
                                Page {chunk.pageNumber}
                              </Badge>
                            )}
                            <Badge variant="secondary" className="text-[10px]">
                              Section {chunk.chunkIndex + 1}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={chunk.passedThreshold ? 'success' : 'warning'}>
                              Match: {(chunk.hybridScore * 100).toFixed(1)}%
                            </Badge>
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed text-foreground/90">
                          {chunk.text}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
