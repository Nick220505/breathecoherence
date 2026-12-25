import { useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { Card } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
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
      className="enter-zoom leave-zoom fixed right-4 bottom-4 z-50"
    >
      <Form {...form}>
        <Card className="bg-background/95 border-brand-500/20 flex h-[600px] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border py-0 shadow-2xl backdrop-blur-lg sm:w-[400px]">
          <ChatHeader
            onClose={handleClose}
            onNewConversation={onNewConversation}
          />
          <ChatMessages
            key={conversationId}
            messages={messages}
            isTyping={isTyping}
          />
          <ChatInput onSubmit={onSubmit} disabled={isTyping} />
        </Card>
      </Form>
    </div>
  );
}
