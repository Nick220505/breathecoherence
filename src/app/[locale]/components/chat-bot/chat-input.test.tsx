import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen, cleanup } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { describe, expect, test, vi, afterEach } from 'vitest';

import {
  chatMessageFormSchema,
  type ChatMessageForm,
} from '@/features/chat/validators';

import { ChatInput } from './chat-input';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key,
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
    <FormProvider {...form}>
      <ChatInput onSubmit={onSubmit} disabled={disabled} />
    </FormProvider>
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

  test('counts the characters only when few are left', () => {
    render(<ChatInputHarness initialMessage="test" onSubmit={vi.fn()} />);
    expect(screen.queryByText(/charactersRemaining/)).not.toBeInTheDocument();
    cleanup();

    render(
      <ChatInputHarness initialMessage={'a'.repeat(950)} onSubmit={vi.fn()} />,
    );
    expect(screen.getByText('charactersRemaining:50')).toBeInTheDocument();
  });

  test('disables input when disabled prop is true', () => {
    render(<ChatInputHarness disabled onSubmit={vi.fn()} />);

    const input = screen.getByPlaceholderText('placeholder');
    expect(input).toBeDisabled();
  });
});
