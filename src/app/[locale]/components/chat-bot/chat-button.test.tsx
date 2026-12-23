import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ChatButton } from './chat-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({
      children,
      onClick,
    }: {
      children: React.ReactNode;
      onClick?: () => void;
    }) => <div onClick={onClick}>{children}</div>,
  },
}));

vi.mock('lucide-react', () => ({
  MessageCircle: () => <div data-testid="message-circle-icon">Icon</div>,
}));

afterEach(() => {
  cleanup();
});

describe('ChatButton', () => {
  test('renders button', () => {
    const handleClick = vi.fn();
    render(<ChatButton onClick={handleClick} />);

    expect(screen.getByTestId('message-circle-icon')).toBeInTheDocument();
  });

  test('calls onClick when button is clicked', () => {
    const handleClick = vi.fn();
    render(<ChatButton onClick={handleClick} />);

    const button = screen.getByRole('button', { name: 'open' });
    fireEvent.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
