import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen, cleanup } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { Form } from '@/components/ui/form';
import {
  chatMessageFormSchema,
  type ChatMessageForm,
} from '@/features/chat/validators';

import { ChatInput } from './chat-input';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

interface ChatInputHarnessProps {
  initialMessage?: string;
  disabled?: boolean;
  onSubmit: (values: ChatMessageForm) => Promise<void>;
}

const ChatInputHarness = ({
  initialMessage = '',
  disabled = false,
  onSubmit,
}: ChatInputHarnessProps) => {
  const form = useForm<ChatMessageForm>({
    resolver: zodResolver(chatMessageFormSchema),
    defaultValues: { message: initialMessage },
  });

  return (
    <Form {...form}>
      <ChatInput onSubmit={onSubmit} disabled={disabled} />
    </Form>
  );
};

afterEach(() => {
  cleanup();
});

describe('ChatInput', () => {
  test('renders input field and submit button', () => {
    render(<ChatInputHarness onSubmit={vi.fn()} />);

    expect(screen.getByPlaceholderText('placeholder')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'send' })).toBeInTheDocument();
  });

  test('shows character count when text is entered', () => {
    render(<ChatInputHarness initialMessage="test" onSubmit={vi.fn()} />);

    expect(screen.getByText('charactersRemaining:996')).toBeInTheDocument();
  });

  test('disables input when disabled prop is true', () => {
    render(<ChatInputHarness disabled onSubmit={vi.fn()} />);

    const input = screen.getByPlaceholderText('placeholder');
    expect(input).toBeDisabled();
  });
});
