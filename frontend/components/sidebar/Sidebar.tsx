'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Trash2,
  Pencil,
  Check,
  X,
  PanelLeftClose,
  SquarePen,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
  IndianRupee,
  FileCheck2,
  Award,
  CalendarClock,
  User,
} from 'lucide-react';
import { cn, groupConversationsByDate } from '@/lib/utils';
import { useTheme } from '@/components/theme-provider';
import { useAuth } from '@/components/auth-provider';
import type { Conversation } from '@/types';

const QUICK_TOPICS = [
  { label: 'Fee structure', icon: IndianRupee, question: 'What is the annual fee structure for B.Tech CSE?' },
  { label: 'Required documents', icon: FileCheck2, question: 'What documents are required during admission verification?' },
  { label: 'Important deadlines', icon: CalendarClock, question: 'What are the important admission deadlines?' },
  { label: 'Scholarships', icon: Award, question: 'What scholarships are available for new students?' },
];

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onQuickQuestion: (question: string) => void;
  open: boolean;
  onClose: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onQuickQuestion,
  open,
  onClose,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, demoLogin, demoLoginEnabled } = useAuth();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [quickBusy, setQuickBusy] = useState<'admin' | 'student' | null>(null);

  const handleSidebarQuickLogin = async (role: 'admin' | 'student') => {
    setQuickBusy(role);
    try {
      await demoLogin(role);
      if (role === 'admin') {
        window.location.href = '/admin';
      }
    } catch {
      window.location.href = '/login';
    } finally {
      setQuickBusy(null);
    }
  };

  const grouped = groupConversationsByDate(conversations);

  const startEdit = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitEdit = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      await onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const renderGroup = (label: string, items: Conversation[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4">
        <p className="mb-1 px-2.5 text-xs font-semibold text-foreground/65">{label}</p>
        <div className="space-y-0.5">
          {items.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                onClick={() => {
                  if (!isEditing) {
                    onSelectConversation(conv.id);
                    onCloseMobile();
                  }
                }}
                className={cn(
                  'group relative flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-[7px] text-[13px] transition-colors',
                  isActive
                    ? 'bg-black/[0.08] font-medium text-foreground dark:bg-white/[0.09]'
                    : 'text-foreground/85 hover:bg-black/[0.05] hover:text-foreground dark:text-foreground/75 dark:hover:bg-white/[0.05]'
                )}
              >
                {isEditing ? (
                  <div
                    className="flex flex-1 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit(conv.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded bg-background px-1.5 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      onClick={() => commitEdit(conv.id)}
                      className="rounded p-0.5 text-emerald-500 hover:bg-muted"
                      aria-label="Save title"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                      aria-label="Cancel rename"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="min-w-0 flex-1 truncate">{conv.title}</p>
                    <div className="hidden items-center gap-0.5 group-hover:flex">
                      <button
                        onClick={(e) => startEdit(conv, e)}
                        className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                        title="Rename"
                        aria-label="Rename conversation"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteConversation(conv.id);
                        }}
                        className="rounded p-1 text-muted-foreground transition-colors hover:text-destructive"
                        title="Delete"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPanelContent = (isMobile: boolean) => (
    <div className="flex h-full w-[264px] flex-col">
      {/* Clean Aligned Header (Matches top bar h-14) */}
      <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
        <button
          onClick={onNewChat}
          className="px-1 text-sm font-semibold tracking-[-0.015em] text-foreground transition-opacity hover:opacity-80"
        >
          CampusGPT
        </button>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => {
              onNewChat();
              if (isMobile) onCloseMobile();
            }}
            className="rounded-lg p-1.5 text-foreground/75 transition-colors hover:bg-black/[0.06] hover:text-foreground dark:text-muted-foreground dark:hover:bg-white/[0.08]"
            title="New chat"
            aria-label="New chat"
          >
            <SquarePen className="h-4 w-4" strokeWidth={1.85} />
          </button>
          <button
            onClick={isMobile ? onCloseMobile : onClose}
            className="rounded-lg p-1.5 text-foreground/75 transition-colors hover:bg-black/[0.06] hover:text-foreground dark:text-muted-foreground dark:hover:bg-white/[0.08]"
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            {isMobile ? (
              <X className="h-4 w-4" strokeWidth={1.85} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.85} />
            )}
          </button>
        </div>
      </div>

      {/* Borderless Primary Actions */}
      <div className="space-y-0.5 px-2.5 pb-3">
        <button
          onClick={() => {
            onNewChat();
            if (isMobile) onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[13px] font-medium text-foreground/90 transition-colors hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.06]"
        >
          <SquarePen className="h-3.5 w-3.5 text-foreground/80 dark:text-muted-foreground" strokeWidth={1.85} />
          <span>New chat</span>
        </button>

        <div className="group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] transition-colors focus-within:bg-black/[0.05] hover:bg-black/[0.035] dark:focus-within:bg-white/[0.06] dark:hover:bg-white/[0.04]">
          <Search className="h-3.5 w-3.5 shrink-0 text-foreground/75 dark:text-muted-foreground" strokeWidth={1.85} />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search chats"
            className="w-full bg-transparent text-[13px] text-foreground placeholder:text-foreground/60 focus:outline-none dark:placeholder:text-muted-foreground/80"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Navigation & History */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3">
        <div className="mb-5">
          <p className="mb-1 px-2.5 text-xs font-semibold text-foreground/65">Topics</p>
          <div className="space-y-0.5">
            {QUICK_TOPICS.map((topic) => {
              const Icon = topic.icon;
              return (
                <button
                  key={topic.label}
                  onClick={() => {
                    onQuickQuestion(topic.question);
                    if (isMobile) onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[13px] font-medium text-foreground/85 transition-colors hover:bg-black/[0.055] hover:text-foreground dark:font-normal dark:text-foreground/80 dark:hover:bg-white/[0.055]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" strokeWidth={1.85} />
                  <span className="truncate">{topic.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* History */}
        {conversations.length === 0 ? (
          <p className="px-2.5 pt-2 text-xs text-foreground/60 dark:text-muted-foreground/65">
            {searchQuery ? 'No matching chats' : 'No recent chats'}
          </p>
        ) : (
          <>
            {renderGroup('Today', grouped.today)}
            {renderGroup('Yesterday', grouped.yesterday)}
            {renderGroup('Older', grouped.older)}
          </>
        )}
      </div>

      {/* Quiet, Flat Modern Footer */}
      <div className="border-t border-[#143e22]/[0.07] p-2.5 dark:border-white/[0.07]">
        <div className="flex items-center justify-between gap-1">
          <Link
            href="/admin"
            className="flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-foreground/80 transition-colors hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]"
          >
            <ShieldCheck className="h-3.5 w-3.5 opacity-70" strokeWidth={1.75} />
            <span>Admin console</span>
          </Link>
          <button
            onClick={toggleTheme}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.07]"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {user && user.role !== 'guest' ? (
          <div className="mt-1 flex items-center justify-between rounded-lg px-2.5 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium leading-tight text-foreground">{user.name}</p>
                <p className="truncate text-[11px] capitalize leading-tight text-muted-foreground">
                  {user.role}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : demoLoginEnabled ? (
          <div className="mt-1.5 flex items-center gap-1 px-1">
            <button
              onClick={() => handleSidebarQuickLogin('student')}
              disabled={quickBusy !== null}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#143e22]/[0.07] bg-white/60 px-2 py-1.5 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/95 disabled:opacity-50 dark:border-transparent dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
            >
              <User className="h-3.5 w-3.5 opacity-75" />
              <span>{quickBusy === 'student' ? '...' : 'User'}</span>
            </button>
            <button
              onClick={() => handleSidebarQuickLogin('admin')}
              disabled={quickBusy !== null}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#143e22]/[0.07] bg-white/60 px-2 py-1.5 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/95 disabled:opacity-50 dark:border-transparent dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
            >
              <ShieldCheck className="h-3.5 w-3.5 opacity-75" />
              <span>{quickBusy === 'admin' ? '...' : 'Admin'}</span>
            </button>
            <Link
              href="/login"
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.07]"
              title="Email login"
            >
              Email
            </Link>
          </div>
        ) : (
          <Link
            href="/login"
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-foreground/80 transition-colors hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]"
          >
            <User className="h-3.5 w-3.5 opacity-70" />
            <span>Sign in</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Smooth Sliding Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: open ? 264 : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'glass-sidebar relative hidden h-screen shrink-0 overflow-hidden md:block',
          !open && 'pointer-events-none border-r-0'
        )}
        aria-hidden={!open}
      >
        <motion.div
          initial={false}
          animate={{ x: open ? 0 : -20 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-[264px]"
        >
          {renderPanelContent(false)}
        </motion.div>
      </motion.aside>

      {/* Mobile Smooth Sliding Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="glass-sidebar fixed inset-y-0 left-0 z-50 h-screen w-[264px] shadow-2xl md:hidden"
            >
              {renderPanelContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
