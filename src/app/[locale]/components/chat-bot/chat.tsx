import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
} from '@/features/chat/constants';
import { readEvents } from '@/features/chat/events';
import type { ChatResponse, Message } from '@/features/chat/types';
import {
  chatMessageFormSchema,
  type ChatMessageForm,
  type ChatRequest,
} from '@/features/chat/validators';
import { authClient } from '@/lib/auth-client';
import type { ErrorResponse } from '@/lib/types';

import { ChatButton } from './chat-button';
import { ChatWindow } from './chat-window';

interface Conversation {
  id: number;
  messages: Message[];
  isTyping: boolean;
  draft: string;
}

export function Chat() {
  const t = useTranslations('Chat');
  const locale = useLocale();
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const [isOpen, setIsOpen] = useState(true);
  const [shouldReturnFocus, setShouldReturnFocus] = useState(false);
  const [conversation, setConversation] = useState<Conversation>({
    id: 0,
    messages: [],
    isTyping: false,
    draft: '',
  });
  const [knownUserId, setKnownUserId] = useState<string | null>(null);
  const messageIdCounter = useRef(0);

  const form = useForm<ChatMessageForm>({
    resolver: zodResolver(chatMessageFormSchema),
    defaultValues: { message: '' },
  });

  const startNewConversation = () => {
    setConversation(({ id }) => ({
      id: id + 1,
      messages: [],
      isTyping: false,
      draft: '',
    }));
  };

  const currentUserId = session?.user.id ?? null;
  if (!isSessionPending && currentUserId !== knownUserId) {
    setKnownUserId(currentUserId);
    if (knownUserId) startNewConversation();
  }

  const messages: Message[] = [
    { id: 'welcome', role: 'assistant', content: t('welcome') },
    ...conversation.messages,
  ];

  const generateId = () => {
    messageIdCounter.current += 1;
    return `msg-${messageIdCounter.current}`;
  };

  const buildChatHistory = (): ChatRequest['chatHistory'] =>
    conversation.messages
      .filter(
        (message, index, allMessages) =>
          !message.isError && !allMessages[index + 1]?.isError,
      )
      .slice(-MAX_HISTORY_MESSAGES)
      .map(({ role, content, products = [] }) => ({
        role,
        content: (
          content || products.map((product) => product.name).join(', ')
        ).slice(0, MAX_HISTORY_MESSAGE_LENGTH),
      }));

  useEffect(() => {
    if (isOpen) setTimeout(() => form.setFocus('message'), 600);
  }, [isOpen, form]);

  useEffect(() => {
    form.reset({ message: conversation.draft }, { keepFieldsRef: true });
  }, [conversation, form]);

  const handleNewConversation = () => {
    startNewConversation();
    setTimeout(() => form.setFocus('message'), 100);
  };

  const handleSubmit = async ({ message }: ChatMessageForm) => {
    if (conversation.isTyping) return;

    const chatRequest: ChatRequest = {
      message,
      chatHistory: buildChatHistory(),
    };

    const replyId = generateId();
    const showReply = (reply: Omit<Message, 'id' | 'role'>) => {
      setConversation((current) =>
        current.id === conversation.id
          ? {
              ...current,
              messages: [
                ...current.messages.filter(({ id }) => id !== replyId),
                { id: replyId, role: 'assistant', ...reply },
              ],
              isTyping: reply.isUnfinished ?? false,
              draft: reply.isError ? message : '',
            }
          : current,
      );
    };

    setConversation({
      ...conversation,
      messages: [
        ...conversation.messages,
        { id: generateId(), role: 'user', content: message },
      ],
      isTyping: true,
      draft: '',
    });

    try {
      const chatResponse = await fetch(`/api/chat?locale=${locale}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chatRequest),
      });

      if (!chatResponse.ok) {
        const { errorCode }: ErrorResponse = await chatResponse.json();
        showReply({
          content: errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
          isError: true,
        });
        return;
      }

      let content = '';
      let answer: ChatResponse | null = null;
      if (chatResponse.body)
        for await (const event of readEvents(chatResponse.body)) {
          if (event.type === 'answer') answer = event.answer;
          else {
            content += event.text;
            showReply({ content, isUnfinished: true });
          }
        }
      showReply(
        answer
          ? { content: answer.response, products: answer.recommendedProducts }
          : { content: t('ChatProcessingError'), isError: true },
      );
    } catch {
      showReply({ content: t('error'), isError: true });
    } finally {
      setTimeout(() => form.setFocus('message'), 100);
    }
  };

  const handleClose = (returnFocus: boolean) => {
    setShouldReturnFocus(returnFocus);
    setIsOpen(false);
  };

  if (!isOpen)
    return (
      <ChatButton
        shouldTakeFocus={shouldReturnFocus}
        onClick={() => setIsOpen(true)}
      />
    );

  return (
    <ChatWindow
      form={form}
      conversationId={conversation.id}
      messages={messages}
      isTyping={conversation.isTyping}
      onClose={handleClose}
      onNewConversation={handleNewConversation}
      onSubmit={handleSubmit}
    />
  );
}
