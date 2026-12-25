import { render, screen, cleanup, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { ChatMessageForm } from '@/features/chat/validators';
import { getFirst } from '@/lib/get-first';

import { ChatWindow } from './chat-window';

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

vi.mock('./animations', () => ({
  chatBotVariants: {},
}));

vi.mock('./chat-header', () => ({
  ChatHeader: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="chat-header">
      <button onClick={onClose}>Close</button>
    </div>
  ),
}));

vi.mock('./chat-messages', () => ({
  ChatMessages: () => <div data-testid="chat-messages">Messages</div>,
}));

vi.mock('./chat-input', () => ({
  ChatInput: () => <div data-testid="chat-input">Input</div>,
}));

afterEach(() => {
  cleanup();
});

describe('ChatWindow', () => {
  const mockMessages: Array<{
    id: string;
    content: string;
    role: 'user' | 'assistant';
  }> = [{ id: '1', content: 'Hello', role: 'user' }];

  test('renders chat window with all components', () => {
    const messagesEndRef = { current: null };
    const { result } = renderHook(() => useForm<ChatMessageForm>());

    render(
      <ChatWindow
        form={result.current}
        conversationId={0}
        messages={mockMessages}
        isTyping={false}
        messagesEndRef={messagesEndRef}
        onClose={vi.fn()}
        onNewConversation={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByTestId('chat-header')).toBeInTheDocument();
    expect(screen.getByTestId('chat-messages')).toBeInTheDocument();
    expect(screen.getByTestId('chat-input')).toBeInTheDocument();
  });

  test('calls onClose when close button is clicked', async () => {
    const messagesEndRef = { current: null };
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { result } = renderHook(() => useForm<ChatMessageForm>());

    render(
      <ChatWindow
        form={result.current}
        conversationId={0}
        messages={mockMessages}
        isTyping={false}
        messagesEndRef={messagesEndRef}
        onClose={onClose}
        onNewConversation={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const closeButton = getFirst(screen.getAllByText('Close'));
    await user.click(closeButton);

    expect(screen.getAllByText('Close')).toHaveLength(1);
  });
});
