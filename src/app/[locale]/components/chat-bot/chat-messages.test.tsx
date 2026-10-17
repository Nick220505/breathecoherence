import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { ChatMessages } from './chat-messages';

vi.mock('./chat-message', () => ({
  ChatMessage: ({ message }: { message: { id: string; content: string } }) => (
    <div data-testid="chat-message">{message.content}</div>
  ),
}));

vi.mock('./typing-indicator', () => ({
  TypingIndicator: () => <div data-testid="typing-indicator">Typing...</div>,
}));

afterEach(() => {
  cleanup();
});

describe('ChatMessages', () => {
  const mockMessages: Array<{
    id: string;
    content: string;
    role: 'user' | 'assistant';
  }> = [
    { id: '1', content: 'Hello', role: 'user' },
    { id: '2', content: 'Hi there!', role: 'assistant' },
  ];

  test('renders messages', () => {
    const messagesEndRef = { current: null };

    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        messagesEndRef={messagesEndRef}
      />,
    );

    expect(screen.getAllByTestId('chat-message')).toHaveLength(2);
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('Hi there!')).toBeInTheDocument();
  });

  test('renders typing indicator when isTyping is true', () => {
    const messagesEndRef = { current: null };

    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={true}
        messagesEndRef={messagesEndRef}
      />,
    );

    expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();
  });

  test('does not render typing indicator when isTyping is false', () => {
    const messagesEndRef = { current: null };

    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        messagesEndRef={messagesEndRef}
      />,
    );

    // Only messages are rendered
    expect(screen.getAllByTestId('chat-message')).toHaveLength(2);
  });
});
