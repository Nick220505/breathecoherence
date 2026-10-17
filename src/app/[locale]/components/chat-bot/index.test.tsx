import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { ChatBot } from './index';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('./chat-button', () => ({
  ChatButton: () => <button data-testid="chat-button">Chat</button>,
}));

vi.mock('./chat-window', () => ({
  ChatWindow: () => <div data-testid="chat-window">Window</div>,
}));

describe('ChatBot', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders chat button when closed', () => {
    render(<ChatBot />);
    expect(screen.getByTestId('chat-button')).toBeInTheDocument();
  });
});
