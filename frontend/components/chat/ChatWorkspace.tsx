'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, AlertCircle, PanelLeftOpen } from 'lucide-react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { WelcomeScreen } from '@/components/chat/WelcomeScreen';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { MessageInput } from '@/components/chat/MessageInput';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/auth-provider';
import { CATEGORY_MAP } from '@/lib/categories';
import { chatApi, streamChat } from '@/services/api';
import type { ChatMessage, Conversation } from '@/types';

interface ChatWorkspaceProps {
  initialConversationId?: string | null;
}

export function ChatWorkspace({ initialConversationId = null }: ChatWorkspaceProps) {
  const { user, loading: authLoading, ensureSession } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversationId
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming, scrollToBottom]);

  const loadConversations = useCallback(async (search = '') => {
    try {
      const res = await chatApi.listConversations(search);
      setConversations(res.conversations);
    } catch {
      // Quietly ignore if DB isn't connected yet
    }
  }, []);

  // Load conversations once we have a user session
  useEffect(() => {
    if (authLoading) return;
    if (user) {
      loadConversations(searchQuery);
    }
  }, [user, authLoading, searchQuery, loadConversations]);

  const loadConversationMessages = useCallback(async (id: string) => {
    setLoadingMessages(true);
    setError(null);
    try {
      const res = await chatApi.getConversation(id);
      setActiveConversationId(res.conversation.id);
      setMessages(res.messages);
      window.history.replaceState(null, '', `/chat/${res.conversation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation.');
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (initialConversationId && user) {
      loadConversationMessages(initialConversationId);
    }
  }, [initialConversationId, user, loadConversationMessages]);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
    setInput('');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/chat');
    }
  }, []);

  const handleSendMessage = useCallback(
    async (overrideText?: string, regenerate = false) => {
      const text = (overrideText ?? input).trim();
      if (!text || isStreaming) return;

      setError(null);
      const sessionUser = user ?? (await ensureSession());
      if (!sessionUser) {
        setError(
          'Unable to connect to CampusGPT right now. Please try again in a moment.'
        );
        return;
      }

      if (!regenerate) {
        setInput('');
      }

      const tempUserId = `temp-user-${Date.now()}`;
      const tempAssistantId = `temp-asst-${Date.now()}`;

      setMessages((prev) => {
        const base =
          regenerate && prev.length > 0 && prev[prev.length - 1].role === 'assistant'
            ? prev.slice(0, -1)
            : [
                ...prev,
                {
                  id: tempUserId,
                  conversationId: activeConversationId ?? 'new',
                  role: 'user' as const,
                  content: text,
                  sources: [],
                  followUpQuestions: [],
                  feedback: null,
                  createdAt: new Date().toISOString(),
                },
              ];
        return [
          ...base,
          {
            id: tempAssistantId,
            conversationId: activeConversationId ?? 'new',
            role: 'assistant' as const,
            content: '',
            category: 'admission',
            sources: [],
            followUpQuestions: [],
            feedback: null,
            createdAt: new Date().toISOString(),
            isStreaming: true,
          },
        ];
      });

      setIsStreaming(true);
      setStreamingStatus('Searching admission details...');

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamChat(
          {
            conversationId: activeConversationId ?? undefined,
            message: text,
            category: 'admission',
            regenerate,
          },
          {
            onMeta: (meta) => {
              setActiveConversationId(meta.conversationId);
              if (typeof window !== 'undefined') {
                window.history.replaceState(null, '', `/chat/${meta.conversationId}`);
              }
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id === tempUserId) {
                    return { ...m, id: meta.userMessageId, conversationId: meta.conversationId };
                  }
                  if (m.id === tempAssistantId) {
                    return { ...m, conversationId: meta.conversationId, category: meta.category };
                  }
                  return m;
                })
              );
            },
            onStatus: (status) => {
              setStreamingStatus(status.label);
              const stepId = status.id ?? status.stage;
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== tempAssistantId) return m;
                  const existing = m.steps ?? [];
                  const nextStep = {
                    id: stepId,
                    label: status.label,
                    detail: status.detail,
                    state: status.state ?? ('active' as const),
                    durationMs: status.durationMs,
                  };
                  const idx = existing.findIndex((s) => s.id === stepId);
                  const updated =
                    idx >= 0
                      ? existing.map((s, i) => (i === idx ? nextStep : s))
                      : [...existing, nextStep];
                  return { ...m, steps: updated };
                })
              );
            },
            onToken: (token) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId ? { ...m, content: m.content + token } : m
                )
              );
            },
            onDone: (doneData) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? {
                        ...m,
                        id: doneData.messageId,
                        conversationId: doneData.conversationId,
                        category: doneData.category,
                        sources: doneData.sources,
                        followUpQuestions: doneData.followUpQuestions,
                        responseTimeMs: doneData.responseTimeMs,
                        retrievalLogId: doneData.retrievalLogId,
                        sufficientContext: doneData.sufficientContext,
                        steps: doneData.steps ?? m.steps,
                        isStreaming: false,
                      }
                    : m
                )
              );
              loadConversations(searchQuery);
            },
            onError: (errMsg) => {
              setError(errMsg);
              setMessages((prev) =>
                prev.filter((m) => !(m.id === tempAssistantId && !m.content))
              );
            },
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const message = err instanceof Error ? err.message : 'Streaming failed.';
          setError(message);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, isStreaming: false } : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
        setStreamingStatus(null);
        abortRef.current = null;
      }
    },
    [
      input,
      isStreaming,
      user,
      ensureSession,
      activeConversationId,
      loadConversations,
      searchQuery,
    ]
  );

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamingStatus(null);
    setMessages((prev) => prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)));
  };

  const handleRegenerate = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.content, true);
    }
  };

  const handleFeedback = async (messageId: string, rating: 'up' | 'down') => {
    try {
      await chatApi.submitFeedback(messageId, rating);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback: rating } : m))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save feedback.');
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    const res = await chatApi.renameConversation(id, title);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: res.conversation.title } : c))
    );
  };

  const handleDeleteConversation = async (id: string) => {
    await chatApi.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      handleNewChat();
    }
  };

  const activeCategoryLabel = CATEGORY_MAP.admission.name;
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <div className="obsidian-canvas flex h-screen w-full overflow-hidden">
      <div className="glass-orb-layer" aria-hidden="true">
        <div className="glass-orb-1" />
        <div className="glass-orb-2" />
        <div className="glass-orb-3" />
      </div>
      <div className="obsidian-grid" aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full overflow-hidden">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectConversation={loadConversationMessages}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onQuickQuestion={(q) => handleSendMessage(q)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Seamless Transparent Top Bar */}
        <header className="relative z-20 flex h-14 shrink-0 items-center justify-between bg-transparent px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground dark:hover:bg-white/[0.08] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="hidden rounded-lg border border-black/10 bg-black/[0.03] p-1.5 text-foreground transition-all hover:bg-black/[0.06] dark:border-white/[0.14] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] md:inline-flex"
                title="Open sidebar"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <div className="flex items-center gap-2.5">
              {!sidebarOpen && (
                <span className="text-sm font-semibold tracking-[-0.015em] text-foreground">
                  CampusGPT
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground/80 dark:text-muted-foreground">
                {activeCategoryLabel}
              </span>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs font-medium text-foreground/80 dark:text-muted-foreground sm:flex">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            <span>CIT Assistant Online</span>
          </div>
        </header>

        {/* Scrollable Chat Area */}
        <main className="flex flex-1 flex-col overflow-y-auto">
          {error && (
            <div className="mx-auto mt-3 max-w-4xl px-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="flex-1">
                  <p>{error}</p>
                </div>
                <button
                  onClick={() => setError(null)}
                  className="text-xs underline opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {loadingMessages ? (
            <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
              <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
              <Skeleton className="h-28 w-5/6 rounded-2xl" />
              <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
            </div>
          ) : messages.length === 0 ? (
            <WelcomeScreen onSubmitExample={(q) => handleSendMessage(q)} />
          ) : (
            <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isLastAssistant={msg.id === lastAssistantId}
                  isAdmin={user?.role === 'admin'}
                  streamingStatus={streamingStatus}
                  onRegenerate={handleRegenerate}
                  onFeedback={handleFeedback}
                  onFollowUpClick={(q) => handleSendMessage(q)}
                />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </main>

        {/* Bottom Input */}
        <MessageInput
          value={input}
          onChange={setInput}
          onSend={() => handleSendMessage()}
          onStop={handleStop}
          isStreaming={isStreaming}
        />
      </div>
      </div>
    </div>
  );
}
