import { Send } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem } from '@/components/ui/form';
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
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="bg-background/95 border-t p-4 backdrop-blur-lg"
    >
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-2"
      >
        <div className="flex gap-2">
          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormControl>
                  <Input
                    placeholder={t('placeholder')}
                    disabled={disabled}
                    maxLength={MAX_MESSAGE_LENGTH}
                    className="bg-background/50 rounded-xl border-purple-500/20 text-sm focus:border-purple-500"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <Button
            type="submit"
            aria-label={t('send')}
            disabled={disabled}
            className="rounded-xl bg-linear-to-r from-purple-600 to-blue-600 px-4 shadow-lg transition-all duration-300 hover:from-purple-700 hover:to-blue-700 hover:shadow-purple-500/20"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {message.length > 0 && (
          <span
            className={`text-xs transition-colors ${
              isNearLimit ? 'text-yellow-500' : 'text-muted-foreground/70'
            }`}
          >
            {t('charactersRemaining', { remaining })}
          </span>
        )}
      </form>
    </motion.div>
  );
}
