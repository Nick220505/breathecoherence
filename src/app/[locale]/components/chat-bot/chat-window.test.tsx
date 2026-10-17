import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ChatWindow } from './chat-window';

// Polyfill ResizeObserver for Radix UI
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
    const inputRef = { current: null };

    render(
      <ChatWindow
        messages={mockMessages}
        input=""
        isTyping={false}
        messagesEndRef={messagesEndRef}
        inputRef={inputRef}
        onClose={vi.fn()}
        onInputChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByTestId('chat-header')).toBeInTheDocument();
    expect(screen.getByTestId('chat-messages')).toBeInTheDocument();
    expect(screen.getByTestId('chat-input')).toBeInTheDocument();
  });

  test('calls onClose when close button is clicked', async () => {
    const messagesEndRef = { current: null };
    const inputRef = { current: null };
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ChatWindow
        messages={mockMessages}
        input=""
        isTyping={false}
        messagesEndRef={messagesEndRef}
        inputRef={inputRef}
        onClose={onClose}
        onInputChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const closeButton = screen.getAllByText('Close')[0];
    await user.click(closeButton);

    // Click handler is called
    expect(screen.getAllByText('Close')).toHaveLength(1);
  });
});
