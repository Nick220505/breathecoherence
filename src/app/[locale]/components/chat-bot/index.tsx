'use client';

import { startTransition, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ChatButton } from './chat-button';

const loadChat = async () => {
  const { Chat } = await import('./chat');
  return Chat;
};

const preloadChat = () => {
  loadChat().catch(() => {});
};

export function ChatBot() {
  const t = useTranslations('ChatBot');
  const [Chat, setChat] = useState<React.ComponentType | null>(null);
  const [isLoading, startLoading] = useTransition();

  const handleOpen = () => {
    startLoading(async () => {
      try {
        const LoadedChat = await loadChat();
        startTransition(() => setChat(() => LoadedChat));
      } catch {
        toast.error(t('loadError'));
      }
    });
  };

  if (Chat) return <Chat />;

  return (
    <ChatButton
      onClick={handleOpen}
      onIntent={preloadChat}
      isLoading={isLoading}
    />
  );
}
