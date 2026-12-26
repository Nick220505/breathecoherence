import { useEffect, useId, useRef } from 'react';
import { FormProvider, type UseFormReturn } from 'react-hook-form';

import { Card } from '@/components/ui/card';
import type { Message } from '@/features/chat/types';
import type { ChatMessageForm } from '@/features/chat/validators';
import { playLeaveAnimation } from '@/lib/leave-animation';

import { ChatHeader } from './chat-header';
import { ChatInput } from './chat-input';
import { ChatMessages } from './chat-messages';

/** Below this width the window covers almost the whole page. */
const SMALL_SCREEN = '(width < 40rem)';

interface ChatWindowProps {
  form: UseFormReturn<ChatMessageForm>;
  conversationId: number;
  messages: Message[];
  isTyping: boolean;
  onClose: (shouldReturnFocus: boolean) => void;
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
  const titleId = useId();
  const windowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    windowRef.current?.focus({ preventScroll: true });
  }, []);

  const closeWindow = async (shouldReturnFocus: boolean) => {
    await playLeaveAnimation(windowRef.current);
    onClose(shouldReturnFocus);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') void closeWindow(true);
  };

  const handleClick = (event: React.MouseEvent) => {
    const isLink =
      event.target instanceof Element && event.target.closest('a') !== null;
    if (isLink && window.matchMedia(SMALL_SCREEN).matches)
      void closeWindow(false);
  };

  return (
    <div
      ref={windowRef}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      className="enter-zoom leave-zoom fixed right-4 bottom-4 z-50 outline-none sm:right-6 sm:bottom-6"
    >
      <FormProvider {...form}>
        <Card className="h-160 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] gap-0 py-0 shadow-2xl sm:w-100">
          <ChatHeader
            titleId={titleId}
            onClose={() => void closeWindow(true)}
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
