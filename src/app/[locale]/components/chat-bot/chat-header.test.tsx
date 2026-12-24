import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ChatHeader } from './chat-header';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

vi.mock('lucide-react', () => ({
  Bot: () => <div data-testid="bot-icon">Bot</div>,
  MessageSquarePlus: () => <div>New</div>,
  X: () => <div data-testid="x-icon">X</div>,
}));

afterEach(() => {
  cleanup();
});

describe('ChatHeader', () => {
  test('renders header with title', () => {
    const handleClose = vi.fn();
    render(<ChatHeader onClose={handleClose} onNewConversation={vi.fn()} />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders bot icon', () => {
    const handleClose = vi.fn();
    render(<ChatHeader onClose={handleClose} onNewConversation={vi.fn()} />);

    expect(screen.getByTestId('bot-icon')).toBeInTheDocument();
  });

  test('renders close button', () => {
    const handleClose = vi.fn();
    render(<ChatHeader onClose={handleClose} onNewConversation={vi.fn()} />);

    expect(screen.getByTestId('x-icon')).toBeInTheDocument();
  });

  test('calls onClose when close button is clicked', () => {
    const handleClose = vi.fn();
    render(<ChatHeader onClose={handleClose} onNewConversation={vi.fn()} />);

    const closeButton = screen.getByRole('button', { name: 'X' });
    fireEvent.click(closeButton);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test('starts a new conversation from its own button', () => {
    const handleClose = vi.fn();
    const handleNewConversation = vi.fn();
    render(
      <ChatHeader
        onClose={handleClose}
        onNewConversation={handleNewConversation}
      />,
    );

    fireEvent.click(screen.getByTitle('newConversation'));

    expect(handleNewConversation).toHaveBeenCalledTimes(1);
    expect(handleClose).not.toHaveBeenCalled();
  });
});
