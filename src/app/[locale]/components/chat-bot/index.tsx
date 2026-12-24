'use client';

import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
} from '@/features/chat/constants';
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

export function ChatBot() {
  const t = useTranslations('ChatBot');
  const locale = useLocale();
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [conversation, setConversation] = useState<Conversation>({
    id: 0,
    messages: [],
    isTyping: false,
    draft: '',
  });
  const [knownUserId, setKnownUserId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const hasMessages = conversation.messages.length > 0;

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        form.setFocus('message');
        if (hasMessages) scrollToBottom();
      }, 600);
    }
  }, [isOpen, form, hasMessages]);

  useEffect(() => {
    form.reset({ message: conversation.draft });
    if (conversation.messages.length > 0) scrollToBottom();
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

    const addReply = (reply: Omit<Message, 'id' | 'role'>) => {
      const replyId = generateId();
      setConversation((current) =>
        current.id === conversation.id
          ? {
              ...current,
              messages: [
                ...current.messages,
                { id: replyId, role: 'assistant', ...reply },
              ],
              isTyping: false,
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
        addReply({
          content: errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
          isError: true,
        });
        return;
      }

      const { response, recommendedProducts }: ChatResponse =
        await chatResponse.json();
      addReply({ content: response, products: recommendedProducts });
    } catch {
      addReply({ content: t('error'), isError: true });
    } finally {
      setTimeout(() => form.setFocus('message'), 100);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {!isOpen ? (
        <ChatButton key="chat-button" onClick={() => setIsOpen(true)} />
      ) : (
        <ChatWindow
          key="chat-window"
          form={form}
          conversationId={conversation.id}
          messages={messages}
          isTyping={conversation.isTyping}
          messagesEndRef={messagesEndRef}
          onClose={() => setIsOpen(false)}
          onNewConversation={handleNewConversation}
          onSubmit={handleSubmit}
        />
      )}
    </AnimatePresence>
  );
}
