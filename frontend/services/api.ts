import type {
  CategoryId,
  CategorySelection,
  ChatMessage,
  Conversation,
  DashboardOverview,
  DocumentItem,
  FaqItem,
  FeedbackItem,
  MessageSource,
  RetrievalLogItem,
  UnansweredItem,
  User,
} from '@/types';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:5000/api';

const TOKEN_KEY = 'campusgpt_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let errorMessage = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errorMessage = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errorMessage);
  }

  return res.json() as Promise<T>;
}

// ============================================================
// Auth
// ============================================================
export const authApi = {
  config: () => apiFetch<{ demoLoginEnabled: boolean }>('/auth/config'),
  me: () => apiFetch<{ user: User }>('/auth/me'),
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  demoLogin: (role: 'admin' | 'student') =>
    apiFetch<{ token: string; user: User }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  register: (name: string, email: string, password: string) =>
    apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  createGuest: () =>
    apiFetch<{ token: string; user: User }>('/auth/guest', { method: 'POST' }),
  logout: () => apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),
};

// ============================================================
// Chat & Conversations
// ============================================================
export const chatApi = {
  listConversations: (search?: string) => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiFetch<{ conversations: Conversation[] }>(`/chat/conversations${query}`);
  },
  createConversation: (category: CategorySelection = 'auto', title?: string) =>
    apiFetch<{ conversation: Conversation }>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ category, title }),
    }),
  getConversation: (id: string) =>
    apiFetch<{ conversation: Conversation; messages: ChatMessage[] }>(
      `/chat/conversations/${id}`
    ),
  renameConversation: (id: string, title: string) =>
    apiFetch<{ conversation: Conversation }>(`/chat/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id: string) =>
    apiFetch<{ message: string }>(`/chat/conversations/${id}`, {
      method: 'DELETE',
    }),
  submitFeedback: (messageId: string, rating: 'up' | 'down', comment?: string) =>
    apiFetch<{ message: string; messageId: string; rating: 'up' | 'down' }>('/feedback', {
      method: 'POST',
      body: JSON.stringify({ messageId, rating, comment }),
    }),
};

export interface StreamEventCallbacks {
  onMeta?: (data: {
    conversationId: string;
    conversationTitle: string;
    userMessageId: string;
    category: CategoryId;
    categorySource: 'manual' | 'auto' | 'memory';
  }) => void;
  onStatus?: (data: {
    id?: string;
    stage: string;
    label: string;
    detail?: string;
    state?: 'active' | 'done' | 'warn';
    durationMs?: number;
  }) => void;
  onToken?: (token: string) => void;
  onDone?: (data: {
    messageId: string;
    conversationId: string;
    conversationTitle?: string;
    category: CategoryId;
    categorySource?: 'manual' | 'auto' | 'memory';
    sources: MessageSource[];
    followUpQuestions: string[];
    responseTimeMs: number;
    sufficientContext: boolean;
    steps?: Array<{
      id: string;
      label: string;
      detail?: string;
      state: 'active' | 'done' | 'warn';
      durationMs?: number;
    }>;
    retrievalLogId?: string;
  }) => void;
  onError?: (message: string) => void;
}

export async function streamChat(
  payload: {
    conversationId?: string;
    message: string;
    category: CategorySelection;
    regenerate?: boolean;
  },
  callbacks: StreamEventCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    credentials: 'include',
    signal,
  });

  if (!res.ok) {
    let errText = `Stream request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errText = data.error;
    } catch {
      // ignore
    }
    throw new Error(errText);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const block of parts) {
      const lines = block.split('\n');
      let eventName = 'message';
      let dataLine = '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }

      if (!dataLine) continue;

      try {
        const parsed = JSON.parse(dataLine);
        if (eventName === 'meta') callbacks.onMeta?.(parsed);
        else if (eventName === 'status') callbacks.onStatus?.(parsed);
        else if (eventName === 'token') callbacks.onToken?.(parsed.token ?? '');
        else if (eventName === 'done') callbacks.onDone?.(parsed);
        else if (eventName === 'error') callbacks.onError?.(parsed.message ?? 'Streaming error');
      } catch {
        // Ignore malformed partial chunk
      }
    }
  }
}

// ============================================================
// Admin APIs
// ============================================================
export const adminApi = {
  getOverview: () => apiFetch<DashboardOverview>('/admin/overview'),
  getUnanswered: () => apiFetch<{ unanswered: UnansweredItem[] }>('/admin/unanswered'),
  getRetrievalLogs: (category?: string) => {
    const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
    return apiFetch<{ logs: RetrievalLogItem[] }>(`/admin/retrieval-logs${q}`);
  },
  getRetrievalLogById: (id: string) =>
    apiFetch<{ log: RetrievalLogItem }>(`/admin/retrieval-logs/${id}`),
  listDocuments: (category?: string) => {
    const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
    return apiFetch<{ documents: DocumentItem[] }>(`/documents${q}`);
  },
  uploadDocument: (formData: FormData) =>
    apiFetch<{ message: string; document: DocumentItem }>('/documents/upload', {
      method: 'POST',
      body: formData,
    }),
  getDocumentDetails: (id: string) =>
    apiFetch<{
      document: DocumentItem & { extractedText: string };
      chunks: Array<{ chunkIndex: number; pageNumber: number | null; text: string }>;
    }>(`/documents/${id}`),
  reindexDocument: (id: string) =>
    apiFetch<{ message: string; document: DocumentItem }>(`/documents/${id}/reindex`, {
      method: 'POST',
    }),
  deleteDocument: (id: string) =>
    apiFetch<{ message: string }>(`/documents/${id}`, { method: 'DELETE' }),
  listFaqs: () => apiFetch<{ faqs: FaqItem[] }>('/faqs'),
  createFaq: (data: {
    question: string;
    answer: string;
    category: CategoryId;
    indexNow: boolean;
  }) =>
    apiFetch<{ faq: FaqItem }>('/faqs', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateFaq: (
    id: string,
    data: { question: string; answer: string; category: CategoryId; indexNow: boolean }
  ) =>
    apiFetch<{ faq: FaqItem }>(`/faqs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  indexFaq: (id: string) =>
    apiFetch<{ message: string; faq: FaqItem }>(`/faqs/${id}/index`, { method: 'POST' }),
  deleteFaq: (id: string) =>
    apiFetch<{ message: string }>(`/faqs/${id}`, { method: 'DELETE' }),
  listFeedback: (rating?: 'up' | 'down') => {
    const q = rating ? `?rating=${rating}` : '';
    return apiFetch<{ feedback: FeedbackItem[] }>(`/feedback${q}`);
  },
};
