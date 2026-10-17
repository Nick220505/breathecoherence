import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ChatInput } from './chat-input';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

afterEach(() => {
  cleanup();
});

describe('ChatInput', () => {
  test('renders input field and submit button', () => {
    const inputRef = { current: null as HTMLInputElement | null };
    const onSubmit = vi.fn();

    render(
      <ChatInput
        value=""
        onChange={vi.fn()}
        onSubmit={onSubmit}
        disabled={false}
        inputRef={inputRef}
      />,
    );

    expect(screen.getByPlaceholderText('placeholder')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  test('shows character count when text is entered', () => {
    const inputRef = { current: null as HTMLInputElement | null };

    render(
      <ChatInput
        value="test"
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        disabled={false}
        inputRef={inputRef}
      />,
    );

    expect(screen.getByText('996 charactersRemaining')).toBeInTheDocument();
  });

  test('disables input when disabled prop is true', () => {
    const inputRef = { current: null as HTMLInputElement | null };

    render(
      <ChatInput
        value=""
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        disabled={true}
        inputRef={inputRef}
      />,
    );

    const input = screen.getByPlaceholderText('placeholder');
    expect(input).toBeDisabled();
  });
});
