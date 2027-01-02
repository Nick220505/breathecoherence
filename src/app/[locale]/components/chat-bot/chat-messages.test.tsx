import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ChatMessages } from './chat-messages';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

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
    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        onSuggestionSelect={vi.fn()}
      />,
    );

    expect(screen.getAllByTestId('chat-message')).toHaveLength(2);
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('Hi there!')).toBeInTheDocument();
  });

  test('renders typing indicator when isTyping is true', () => {
    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={true}
        onSuggestionSelect={vi.fn()}
      />,
    );

    expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();
  });

  test('does not render typing indicator when isTyping is false', () => {
    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        onSuggestionSelect={vi.fn()}
      />,
    );

    expect(screen.getAllByTestId('chat-message')).toHaveLength(2);
  });

  test('replaces the typing indicator with the answer, silent until it is complete', () => {
    render(
      <ChatMessages
        messages={[mockMessages[0], { ...mockMessages[1], isUnfinished: true }]}
        isTyping={true}
        onSuggestionSelect={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('typing-indicator')).not.toBeInTheDocument();
    expect(screen.getByText('Hi there!').closest('[inert]')).not.toBeNull();
    expect(screen.getByText('Hello').closest('[inert]')).toBeNull();
  });

  test('names the conversation and announces new messages', () => {
    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        onSuggestionSelect={vi.fn()}
      />,
    );

    expect(screen.getByRole('region', { name: 'label' })).toBeInTheDocument();
    expect(screen.getByRole('log')).toHaveTextContent('Hi there!');
  });

  test('keeps each question in view above its answer', () => {
    const { container } = render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        onSuggestionSelect={vi.fn()}
      />,
    );

    const anchors = container.querySelectorAll('[data-scroll-anchor="true"]');
    expect(anchors).toHaveLength(1);
    expect(anchors[0]).toHaveTextContent('Hello');
  });

  test('suggests questions until the customer asks one', async () => {
    const user = userEvent.setup();
    const onSuggestionSelect = vi.fn();
    render(
      <ChatMessages
        messages={[mockMessages[1]]}
        isTyping={false}
        onSuggestionSelect={onSuggestionSelect}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'essences' }));
    expect(onSuggestionSelect).toHaveBeenCalledExactlyOnceWith('essences');
    cleanup();

    render(
      <ChatMessages
        messages={mockMessages}
        isTyping={false}
        onSuggestionSelect={onSuggestionSelect}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'essences' }),
    ).not.toBeInTheDocument();
  });
});
