'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { z } from 'zod';

import type { Message } from '@/features/chat/types';
import {
  chatRequestSchema,
  type ChatResponse,
} from '@/features/chat/validators';
import type { ErrorResponse } from '@/lib/types';

import { ChatButton } from './chat-button';
import { ChatWindow } from './chat-window';

export function ChatBot() {
  const t = useTranslations('ChatBot');
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: t('welcome'),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messageIdCounter = useRef(0);

  const generateId = () => {
    messageIdCounter.current += 1;
    return `msg-${messageIdCounter.current}`;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
        scrollToBottom();
      }, 600);
    }
  }, [isOpen]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMessage = input;
    const chatHistory = messages.map(({ role, content }) => ({
      role,
      content,
    }));

    const validation = chatRequestSchema.safeParse({
      message: userMessage,
      chatHistory,
    });

    if (!validation.success) {
      const errors = z.flattenError(validation.error);
      const errorMessage =
        errors.fieldErrors.message?.[0] ||
        errors.fieldErrors.chatHistory?.[0] ||
        t('validationError');

      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: 'assistant',
          content: errorMessage,
        },
      ]);
      return;
    }

    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: generateId(), role: 'user', content: userMessage },
    ]);
    setIsTyping(true);

    try {
      const chatResponse = await fetch(`/api/chat?locale=${locale}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          chatHistory,
        }),
      });

      if (!chatResponse.ok) {
        const { errorCode }: ErrorResponse = await chatResponse.json();
        if (errorCode && t.has(errorCode)) {
          setMessages((prev) => [
            ...prev,
            {
              id: generateId(),
              role: 'assistant',
              content: t(errorCode),
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: generateId(),
              role: 'assistant',
              content: t('error'),
            },
          ]);
        }
        return;
      }

      const { response, recommendedProducts }: ChatResponse =
        await chatResponse.json();

      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: 'assistant',
          content: response,
          products: recommendedProducts,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: generateId(), role: 'assistant', content: t('error') },
      ]);
    } finally {
      setIsTyping(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };
  return (
    <AnimatePresence mode="wait">
      {!isOpen ? (
        <ChatButton key="chat-button" onClick={() => setIsOpen(true)} />
      ) : (
        <ChatWindow
          key="chat-window"
          messages={messages}
          input={input}
          isTyping={isTyping}
          messagesEndRef={messagesEndRef}
          inputRef={inputRef}
          onClose={() => setIsOpen(false)}
          onInputChange={setInput}
          onSubmit={handleSubmit}
        />
      )}
    </AnimatePresence>
  );
}
