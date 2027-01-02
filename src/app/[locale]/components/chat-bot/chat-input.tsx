import { SendHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useFormContext, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_MESSAGE_LENGTH } from '@/features/chat/constants';
import type { ChatMessageForm } from '@/features/chat/validators';

interface ChatInputProps {
  onSubmit: (values: ChatMessageForm) => Promise<void>;
  disabled: boolean;
}

export function ChatInput({ onSubmit, disabled }: ChatInputProps) {
  const t = useTranslations('ChatInput');
  const form = useFormContext<ChatMessageForm>();
  const message = useWatch({ control: form.control, name: 'message' });
  const remaining = MAX_MESSAGE_LENGTH - message.length;
  const isNearLimit = remaining <= 100;

  return (
    <div className="border-t p-3">
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-2"
      >
        <div className="flex gap-2">
          <Controller
            control={form.control}
            name="message"
            render={({ field, fieldState }) => (
              <Input
                {...field}
                placeholder={t('placeholder')}
                disabled={disabled}
                maxLength={MAX_MESSAGE_LENGTH}
                aria-invalid={fieldState.invalid}
                aria-label={t('placeholder')}
                className="rounded-full px-4"
              />
            )}
          />
          <Button
            type="submit"
            aria-label={t('send')}
            disabled={disabled}
            size="icon"
            className="size-11"
          >
            <SendHorizontal />
          </Button>
        </div>
        {isNearLimit && (
          <p className="text-warning-foreground px-4 text-xs">
            {t('charactersRemaining', { remaining })}
          </p>
        )}
      </form>
    </div>
  );
}
