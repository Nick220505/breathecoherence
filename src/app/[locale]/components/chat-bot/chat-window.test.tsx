import { render, screen, cleanup, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { ChatMessageForm } from '@/features/chat/validators';

import { ChatWindow } from './chat-window';

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

vi.mock('./chat-header', () => ({
  ChatHeader: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="chat-header">
      <button onClick={onClose}>Close</button>
    </div>
  ),
}));

vi.mock('./chat-messages', () => ({
  ChatMessages: () => (
    <div data-testid="chat-messages">
      Messages <a href="#product">Product</a>
    </div>
  ),
}));

vi.mock('./chat-input', () => ({
  ChatInput: () => <div data-testid="chat-input">Input</div>,
}));

const renderWindow = ({ isSmallScreen = false } = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: isSmallScreen }));
  const onClose = vi.fn();
  const { result } = renderHook(() => useForm<ChatMessageForm>());
  render(
    <ChatWindow
      form={result.current}
      conversationId={0}
      messages={[]}
      isTyping={false}
      onClose={onClose}
      onNewConversation={vi.fn()}
      onSubmit={vi.fn()}
    />,
  );
  return { onClose, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ChatWindow', () => {
  const mockMessages: Array<{
    id: string;
    content: string;
    role: 'user' | 'assistant';
  }> = [{ id: '1', content: 'Hello', role: 'user' }];

  test('renders chat window with all components', () => {
    const { result } = renderHook(() => useForm<ChatMessageForm>());

    render(
      <ChatWindow
        form={result.current}
        conversationId={0}
        messages={mockMessages}
        isTyping={false}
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
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { result } = renderHook(() => useForm<ChatMessageForm>());

    render(
      <ChatWindow
        form={result.current}
        conversationId={0}
        messages={mockMessages}
        isTyping={false}
        onClose={onClose}
        onNewConversation={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const closeButton = screen.getAllByText('Close')[0];
    await user.click(closeButton);

    expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
  });

  test('closes with the Escape key', async () => {
    const { onClose, user } = renderWindow();

    expect(screen.getByRole('dialog')).toHaveFocus();
    await user.keyboard('a{Escape}');

    expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
  });

  test('gets out of the way when a phone opens a link', async () => {
    const { onClose, user } = renderWindow({ isSmallScreen: true });

    await user.click(screen.getByTestId('chat-messages'));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('link', { name: 'Product' }));

    await vi.waitFor(() =>
      expect(onClose).toHaveBeenCalledExactlyOnceWith(false),
    );
  });

  test('stays next to the page that a wide screen opens', async () => {
    const { onClose, user } = renderWindow();

    await user.click(screen.getByRole('link', { name: 'Product' }));

    expect(onClose).not.toHaveBeenCalled();
  });
});
