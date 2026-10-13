import { motion } from 'motion/react';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
  disabled: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

export function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled,
  inputRef,
}: ChatInputProps) {
  const t = useTranslations('ChatInput');
  const remaining = 1000 - value.length;
  const isNearLimit = remaining <= 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="bg-background/95 border-t p-4 backdrop-blur-lg"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t('placeholder')}
            disabled={disabled}
            maxLength={1000}
            className="bg-background/50 rounded-xl border-purple-500/20 text-sm focus:border-purple-500"
          />
          <Button
            type="submit"
            disabled={disabled}
            className="rounded-xl bg-linear-to-r from-purple-600 to-blue-600 px-4 shadow-lg transition-all duration-300 hover:from-purple-700 hover:to-blue-700 hover:shadow-purple-500/20"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {value.length > 0 && (
          <span
            className={`text-xs transition-colors ${
              isNearLimit ? 'text-yellow-500' : 'text-muted-foreground/70'
            }`}
          >
            {remaining} {t('charactersRemaining')}
          </span>
        )}
      </form>
    </motion.div>
  );
}
