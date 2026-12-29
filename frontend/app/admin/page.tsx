'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  FileText,
  GraduationCap,
  HelpCircle,
  Loader2,
  LogOut,
  MessageSquareHeart,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/components/auth-provider';
import { useTheme } from '@/components/theme-provider';
import { OverviewPanel } from '@/components/dashboard/OverviewPanel';
import { DocumentManager } from '@/components/dashboard/DocumentManager';
import { FaqManager } from '@/components/dashboard/FaqManager';
import { RagInspector } from '@/components/dashboard/RagInspector';
import {
  FeedbackPanel,
  UnansweredPanel,
} from '@/components/dashboard/FeedbackUnansweredPanels';
import { adminApi } from '@/services/api';
import { cn } from '@/lib/utils';
import type {
  DashboardOverview,
  DocumentItem,
  FaqItem,
  FeedbackItem,
  RetrievalLogItem,
  UnansweredItem,
} from '@/types';

type TabId = 'overview' | 'documents' | 'inspector' | 'faqs' | 'feedback' | 'unanswered';

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'inspector', label: 'Answer Insights', icon: Activity },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
  { id: 'feedback', label: 'Feedback', icon: MessageSquareHeart },
  { id: 'unanswered', label: 'Unanswered', icon: AlertTriangle },
];

function AdminDashboardContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabId | null) ?? 'overview';
  const initialLogId = searchParams.get('log');

  const { user, loading: authLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<TabId>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [unanswered, setUnanswered] = useState<UnansweredItem[]>([]);
  const [logs, setLogs] = useState<RetrievalLogItem[]>([]);
  const [logCategory, setLogCategory] = useState('admission');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, docRes, faqRes, fbRes, unRes, logRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listDocuments(),
        adminApi.listFaqs(),
        adminApi.listFeedback(),
        adminApi.getUnanswered(),
        adminApi.getRetrievalLogs(logCategory),
      ]);
      setOverview(ovRes);
      setDocuments(docRes.documents);
      setFaqs(faqRes.faqs);
      setFeedback(fbRes.feedback);
      setUnanswered(unRes.unanswered);
      setLogs(logRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [logCategory]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'admin') {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [authLoading, user, loadAll]);

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="obsidian-canvas flex min-h-screen items-center justify-center overflow-hidden px-4">
        <div className="glass-orb-layer" aria-hidden="true">
          <div className="glass-orb-1" />
          <div className="glass-orb-2" />
        </div>
        <div className="obsidian-grid" aria-hidden="true" />
        <Card className="relative z-10 w-full max-w-md text-center shadow-2xl">
          <CardHeader>
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <CardTitle>Admin Access Required</CardTitle>
            <CardDescription>
              Sign in with an administrator account to manage college documents, FAQs, feedback,
              and review how answers are generated.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            <Link href="/login">
              <Button className="w-full">Go to Admin Login</Button>
            </Link>
            <Link href="/chat">
              <Button variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4" />
                Back to CampusGPT Chat
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="obsidian-canvas min-h-screen overflow-x-hidden">
      <div className="glass-orb-layer" aria-hidden="true">
        <div className="glass-orb-1" />
        <div className="glass-orb-2" />
      </div>
      <div className="obsidian-grid" aria-hidden="true" />
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/chat"
              className="flex items-center gap-2.5 text-sm font-semibold text-foreground"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/10 bg-black/[0.04] text-foreground dark:border-white/[0.16] dark:bg-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <GraduationCap className="h-4 w-4" />
              </div>
              <span className="hidden sm:inline">CampusGPT</span>
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={loadAll} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link href="/chat">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chat</span>
              </Button>
            </Link>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={logout} title="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading && !overview ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {tab === 'overview' && overview && <OverviewPanel data={overview} />}
            {tab === 'documents' && (
              <DocumentManager documents={documents} onRefresh={loadAll} />
            )}
            {tab === 'inspector' && (
              <RagInspector
                logs={logs}
                initialLogId={initialLogId}
                filterCategory={logCategory}
                onFilterChange={setLogCategory}
              />
            )}
            {tab === 'faqs' && <FaqManager faqs={faqs} onRefresh={loadAll} />}
            {tab === 'feedback' && <FeedbackPanel items={feedback} />}
            {tab === 'unanswered' && <UnansweredPanel items={unanswered} />}
          </>
        )}
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
