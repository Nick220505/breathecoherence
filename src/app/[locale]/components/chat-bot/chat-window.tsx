import { useRef } from 'react';
import { FormProvider, type UseFormReturn } from 'react-hook-form';

import { Card } from '@/components/ui/card';
import type { Message } from '@/features/chat/types';
import type { ChatMessageForm } from '@/features/chat/validators';
import { playLeaveAnimation } from '@/lib/leave-animation';

import { ChatHeader } from './chat-header';
import { ChatInput } from './chat-input';
import { ChatMessages } from './chat-messages';

interface ChatWindowProps {
  form: UseFormReturn<ChatMessageForm>;
  conversationId: number;
  messages: Message[];
  isTyping: boolean;
  onClose: () => void;
  onNewConversation: () => void;
  onSubmit: (values: ChatMessageForm) => Promise<void>;
}

export function ChatWindow({
  form,
  conversationId,
  messages,
  isTyping,
  onClose,
  onNewConversation,
  onSubmit,
}: ChatWindowProps) {
  const windowRef = useRef<HTMLDivElement>(null);

  const handleClose = async () => {
    await playLeaveAnimation(windowRef.current);
    onClose();
  };

  return (
    <div
      ref={windowRef}
      className="enter-zoom leave-zoom fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6"
    >
      <FormProvider {...form}>
        <Card className="h-160 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] gap-0 py-0 shadow-2xl sm:w-100">
          <ChatHeader
            onClose={handleClose}
            onNewConversation={onNewConversation}
          />
          <ChatMessages
            key={conversationId}
            messages={messages}
            isTyping={isTyping}
            onSuggestionSelect={(message) => void onSubmit({ message })}
          />
          <ChatInput onSubmit={onSubmit} disabled={isTyping} />
        </Card>
      </FormProvider>
    </div>
  );
}
