'use client';

import { useParams } from 'next/navigation';
import { ChatWorkspace } from '@/components/chat/ChatWorkspace';

export default function ChatConversationPage() {
  const params = useParams<{ id: string }>();
  return <ChatWorkspace initialConversationId={params?.id ?? null} />;
}
