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
import { ChatSuggestions } from './chat-suggestions';
import { TypingIndicator } from './typing-indicator';

interface ChatMessagesProps {
  messages: Message[];
  isTyping: boolean;
  onSuggestionSelect: (message: string) => void;
}

export function ChatMessages({
  messages,
  isTyping,
  onSuggestionSelect,
}: ChatMessagesProps) {
  const t = useTranslations('ChatMessages');
  const hasQuestions = messages.some(({ role }) => role === 'user');
  const isAnswerVisible = messages.some(({ isUnfinished }) => isUnfinished);

  return (
    <MessageScrollerProvider
      defaultScrollPosition={hasQuestions ? 'last-anchor' : 'start'}
    >
      <MessageScroller className="flex-1">
        <MessageScrollerViewport aria-label={t('label')}>
          <MessageScrollerContent className="p-4">
            {messages.map((message) => (
              <MessageScrollerItem
                key={message.id}
                messageId={message.id}
                scrollAnchor={message.role === 'user'}
                inert={message.isUnfinished}
              >
                <ChatMessage message={message} />
              </MessageScrollerItem>
            ))}
            {!hasQuestions && (
              <MessageScrollerItem>
                <ChatSuggestions onSelect={onSuggestionSelect} />
              </MessageScrollerItem>
            )}
            {isTyping && !isAnswerVisible && (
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
