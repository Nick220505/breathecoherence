import { ArrowDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller';
import type { Message } from '@/features/chat/types';

import { ChatMessage } from './chat-message';
import { TypingIndicator } from './typing-indicator';

interface ChatMessagesProps {
  messages: Message[];
  isTyping: boolean;
}

export function ChatMessages({ messages, isTyping }: ChatMessagesProps) {
  const t = useTranslations('ChatMessages');
  const hasQuestions = messages.some(({ role }) => role === 'user');

  return (
    <MessageScrollerProvider
      defaultScrollPosition={hasQuestions ? 'last-anchor' : 'start'}
    >
      <MessageScroller className="flex-1">
        <MessageScrollerViewport
          aria-label={t('label')}
          className="scrollbar-thumb-brand-600 scrollbar-track-transparent"
        >
          <MessageScrollerContent className="p-4">
            {messages.map((message) => (
              <MessageScrollerItem
                key={message.id}
                messageId={message.id}
                scrollAnchor={message.role === 'user'}
              >
                <ChatMessage message={message} />
              </MessageScrollerItem>
            ))}
            {isTyping && (
              <MessageScrollerItem>
                <TypingIndicator />
              </MessageScrollerItem>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton aria-label={t('scrollToEnd')}>
          <ArrowDown />
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
