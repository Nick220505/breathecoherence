import { motion } from 'motion/react';
import type { UseFormReturn } from 'react-hook-form';

import { Card } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import type { Message } from '@/features/chat/types';
import type { ChatMessageForm } from '@/features/chat/validators';

import { chatBotVariants } from './animations';
import { ChatHeader } from './chat-header';
import { ChatInput } from './chat-input';
import { ChatMessages } from './chat-messages';

interface ChatWindowProps {
  form: UseFormReturn<ChatMessageForm>;
  conversationId: number;
  messages: Message[];
  isTyping: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onNewConversation: () => void;
  onSubmit: (values: ChatMessageForm) => Promise<void>;
}

export function ChatWindow({
  form,
  conversationId,
  messages,
  isTyping,
  messagesEndRef,
  onClose,
  onNewConversation,
  onSubmit,
}: ChatWindowProps) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={chatBotVariants}
      className="fixed right-4 bottom-4 z-50"
    >
      <Form {...form}>
        <Card className="bg-background/95 flex h-[600px] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-purple-500/20 py-0 shadow-2xl backdrop-blur-lg sm:w-[400px]">
          <ChatHeader onClose={onClose} onNewConversation={onNewConversation} />
          <ChatMessages
            key={conversationId}
            messages={messages}
            isTyping={isTyping}
            messagesEndRef={messagesEndRef}
          />
          <ChatInput onSubmit={onSubmit} disabled={isTyping} />
        </Card>
      </Form>
    </motion.div>
  );
}
