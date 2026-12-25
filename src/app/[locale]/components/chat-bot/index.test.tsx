import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ChatBot } from './index';

const toastError = vi.hoisted(() => vi.fn());
const importChat = vi.fn();

vi.mock('sonner', () => ({ toast: { error: toastError } }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

beforeEach(() => {
  vi.doMock('./chat', () => importChat());
});

afterEach(() => {
  cleanup();
  vi.doUnmock('./chat');
  vi.resetModules();
  vi.clearAllMocks();
});

const loadedChat = { Chat: () => <p>Conversation</p> };

describe('ChatBot', () => {
  test('does not download the chat until someone uses the button', () => {
    render(<ChatBot />);

    expect(screen.getByRole('button', { name: 'open' })).toBeInTheDocument();
    expect(importChat).not.toHaveBeenCalled();
  });

  test('starts the download when the pointer reaches the button', async () => {
    importChat.mockResolvedValue(loadedChat);
    const user = userEvent.setup();
    render(<ChatBot />);

    await user.hover(screen.getByRole('button', { name: 'open' }));

    await vi.waitFor(() => expect(importChat).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Conversation')).not.toBeInTheDocument();
  });

  test('says that it is opening and then shows the chat', async () => {
    const download = Promise.withResolvers<typeof loadedChat>();
    importChat.mockReturnValue(download.promise);
    const user = userEvent.setup();
    render(<ChatBot />);

    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(
      await screen.findByRole('button', { name: 'opening' }),
    ).toBeInTheDocument();
    download.resolve(loadedChat);

    expect(await screen.findByText('Conversation')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('keeps the button and explains it when the download fails', async () => {
    importChat.mockRejectedValue(new Error('Network down'));
    const user = userEvent.setup();
    render(<ChatBot />);

    await user.click(screen.getByRole('button', { name: 'open' }));

    await vi.waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('loadError'),
    );
    expect(
      await screen.findByRole('button', { name: 'open' }),
    ).toBeInTheDocument();
  });
});
