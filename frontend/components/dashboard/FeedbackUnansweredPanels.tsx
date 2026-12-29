'use client';

import React from 'react';
import { ThumbsUp, ThumbsDown, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_MAP } from '@/lib/categories';
import { formatRelativeDate } from '@/lib/utils';
import type { FeedbackItem, UnansweredItem } from '@/types';

export function FeedbackPanel({ items }: { items: FeedbackItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Feedback ({items.length})</CardTitle>
        <CardDescription>
          Thumbs up and thumbs down ratings submitted on CampusGPT answers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No feedback ratings collected yet.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.rating === 'up' ? 'success' : 'destructive'}>
                      {item.rating === 'up' ? (
                        <ThumbsUp className="h-3 w-3" />
                      ) : (
                        <ThumbsDown className="h-3 w-3" />
                      )}
                      {item.rating === 'up' ? 'Helpful' : 'Needs Improvement'}
                    </Badge>
                    {item.category && (
                      <Badge variant="outline">
                        {CATEGORY_MAP[item.category]?.shortName ?? item.category}
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {formatRelativeDate(item.createdAt)}
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">{item.question}</p>
                <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {item.response}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function UnansweredPanel({ items }: { items: UnansweredItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Unanswered Questions ({items.length})
        </CardTitle>
        <CardDescription>
          Questions that did not have enough matching college information — add missing documents
          or FAQs to improve answers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Great! No unanswered questions have been logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Question</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Best Match</th>
                  <th className="py-2 pr-3 font-medium">Latency</th>
                  <th className="py-2 font-medium">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40">
                    <td className="py-2.5 pr-3 font-medium text-foreground">{item.query}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="outline">
                        {CATEGORY_MAP[item.category]?.shortName ?? item.category}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-xs">
                      {(item.topScore * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                      {item.retrievalLatencyMs}ms
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">
                      {formatRelativeDate(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
