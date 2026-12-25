import type { Message } from '@/features/chat/types';

import { ChatMessage } from './chat-message';
import { TypingIndicator } from './typing-indicator';

interface ChatMessagesProps {
  messages: Message[];
  isTyping: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}

export function ChatMessages({
  messages,
  isTyping,
  messagesEndRef,
}: ChatMessagesProps) {
  return (
    <div className="scrollbar-thumb-brand-600 flex-1 scrollbar-thin scrollbar-track-transparent space-y-4 overflow-y-auto p-4">
      {messages.map((message) => (
        <ChatMessage key={message.id} message={message} />
      ))}
      {isTyping && <TypingIndicator />}
      <div ref={messagesEndRef} />
    </div>
  );
}
