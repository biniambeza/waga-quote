import type { Metadata } from 'next';
import { QuoteChatbot } from '@/components/chat/QuoteChatbot';

export const metadata: Metadata = {
  title: 'Quote Assistant — Waga Quote',
  description:
    'Ask for construction material quotes by text or voice in Amharic or English.',
};

export default function ChatPage() {
  return <QuoteChatbot />;
}
