import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { TypingIndicator } from './typing-indicator';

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

describe('TypingIndicator', () => {
  test('renders typing text', () => {
    render(<TypingIndicator />);

    expect(screen.getByText('typing')).toBeInTheDocument();
  });

  test('renders container', () => {
    render(<TypingIndicator />);

    expect(screen.getByText('typing')).toBeInTheDocument();
  });
});
