import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface ChatSuggestionsProps {
  onSelect: (message: string) => void;
}

export function ChatSuggestions({ onSelect }: Readonly<ChatSuggestionsProps>) {
  const t = useTranslations('ChatSuggestions');
  const suggestions = [t('essences'), t('blend'), t('appointments')];

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex flex-col items-start gap-2"
    >
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion}
          variant="outline"
          className="h-auto py-2 text-left whitespace-normal"
          onClick={() => onSelect(suggestion)}
        >
          {suggestion}
        </Button>
      ))}
    </div>
  );
}
