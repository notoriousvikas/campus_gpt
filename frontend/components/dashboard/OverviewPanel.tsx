'use client';

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  MessageSquare,
  HelpCircle,
  FileText,
  Layers,
  Clock,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Cpu,
  Database,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { DashboardOverview } from '@/types';

const FEEDBACK_COLORS = ['#10b981', '#ef4444'];

export function OverviewPanel({ data }: { data: DashboardOverview }) {
  const { stats, categoryBreakdown, system } = data;

  const statCards = [
    {
      label: 'Total Conversations',
      value: stats.totalConversations,
      icon: MessageSquare,
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Total Questions',
      value: stats.totalQuestions,
      icon: HelpCircle,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'Indexed Documents',
      value: `${stats.indexedDocuments} / ${stats.totalDocuments}`,
      icon: FileText,
      accent: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Indexed Sections',
      value: stats.totalChunks,
      icon: Layers,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Avg Response Time',
      value: stats.avgResponseTimeMs ? `${(stats.avgResponseTimeMs / 1000).toFixed(2)}s` : '—',
      icon: Clock,
      accent: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Positive Feedback',
      value: stats.positiveFeedback,
      icon: ThumbsUp,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Negative Feedback',
      value: stats.negativeFeedback,
      icon: ThumbsDown,
      accent: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'Unanswered Queries',
      value: stats.unansweredQuestions,
      icon: AlertTriangle,
      accent: 'text-orange-600 dark:text-orange-400',
    },
  ];

  const admissionBreakdown = categoryBreakdown.filter((c) => c.category === 'admission');
  const feedbackData = [
    { name: 'Positive', value: stats.positiveFeedback },
    { name: 'Negative', value: stats.negativeFeedback },
  ];
  const hasFeedback = stats.positiveFeedback + stats.negativeFeedback > 0;

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label}>
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                    {item.value}
                  </p>
                </div>
                <div className="rounded-lg bg-muted p-2">
                  <Icon className={`h-4 w-4 ${item.accent}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Admission Activity Summary</CardTitle>
            <CardDescription>
              Live question and document counts for Admission Enquiries
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={admissionBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="questions" name="Questions" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="chunks" name="Sections" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="unanswered" name="Unanswered" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Feedback Ratio</CardTitle>
            <CardDescription>Student thumbs up vs. thumbs down</CardDescription>
          </CardHeader>
          <CardContent className="flex h-[280px] flex-col items-center justify-center">
            {hasFeedback ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={feedbackData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {feedbackData.map((entry, idx) => (
                      <Cell key={entry.name} fill={FEEDBACK_COLORS[idx]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-sm text-muted-foreground">
                No feedback ratings submitted yet. Ask a question and rate an answer to populate
                this chart.
              </p>
            )}
            <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Positive ({stats.positiveFeedback})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Negative ({stats.negativeFeedback})
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Cpu className="h-4 w-4 text-primary" />
              Assistant Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Assistant Availability</span>
              <Badge variant={system.groqConfigured ? 'success' : 'destructive'}>
                {system.groqConfigured ? 'Online' : 'Offline'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Knowledge Base</span>
              <Badge variant={stats.totalChunks > 0 ? 'success' : 'warning'}>
                {stats.totalChunks > 0 ? 'Ready' : 'Empty'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Document Search</span>
              <Badge variant={system.embedding.loaded ? 'success' : 'secondary'}>
                {system.embedding.loaded ? 'Active' : 'Warming Up'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Focus Area</span>
              <span className="font-medium">Admission Enquiries</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Database className="h-4 w-4 text-primary" />
              Search &amp; Speed Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Sources Checked per Answer</span>
              <span className="font-medium">Up to {system.topK} sections</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Minimum Match Quality</span>
              <span className="font-medium">{Math.round(system.similarityThreshold * 100)}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Avg Lookup Time</span>
              <span className="font-medium">{stats.avgRetrievalTimeMs} ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Avg Reply Time</span>
              <span className="font-medium">{stats.avgGenerationTimeMs} ms</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
