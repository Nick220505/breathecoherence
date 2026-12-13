import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UseFormReturn } from 'react-hook-form';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { ChatMessageForm } from '@/features/chat/validators';

import { ChatBot } from './index';

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
  useLocale: () => 'en',
}));

vi.mock('./chat-button', () => ({
  ChatButton: ({ onClick }: { onClick: () => void }) => (
    <button data-testid="chat-button" onClick={onClick}>
      Chat
    </button>
  ),
}));

vi.mock('./chat-window', () => ({
  ChatWindow: ({
    form,
    onSubmit,
    messages,
  }: {
    form: UseFormReturn<ChatMessageForm>;
    onSubmit: (values: ChatMessageForm) => Promise<void>;
    messages: { id: string; content: string }[];
  }) => (
    <>
      <div>
        {messages.map((message) => (
          <p key={message.id}>{message.content}</p>
        ))}
      </div>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <input placeholder="chat-message" {...form.register('message')} />
        <button type="submit">Send</button>
      </form>
    </>
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ChatBot', () => {
  test('renders chat button when closed', () => {
    render(<ChatBot />);
    expect(screen.getByTestId('chat-button')).toBeInTheDocument();
  });

  test('does not send a message when the input is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<ChatBot />);
    await user.click(screen.getByTestId('chat-button'));
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('does not send a whitespace-only message', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<ChatBot />);
    await user.click(screen.getByTestId('chat-button'));
    await user.type(screen.getByPlaceholderText('chat-message'), '   ');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('sends the message and clears the input', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: 'Hello!', recommendedProducts: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<ChatBot />);
    await user.click(screen.getByTestId('chat-button'));
    const input = screen.getByPlaceholderText('chat-message');
    await user.type(input, 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(input).toHaveValue('');
  });

  test('shows the localized controlled error when the AI provider fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ errorCode: 'ChatProcessingError' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<ChatBot />);
    await user.click(screen.getByTestId('chat-button'));
    await user.type(screen.getByPlaceholderText('chat-message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('ChatProcessingError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
  });
});
