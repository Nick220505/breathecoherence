import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface ChatButtonProps {
  onClick: () => void;
  onIntent?: () => void;
  isLoading?: boolean;
}

export function ChatButton({
  onClick,
  onIntent,
  isLoading = false,
}: ChatButtonProps) {
  const t = useTranslations('ChatButton');

  return (
    <Button
      aria-label={isLoading ? t('opening') : t('open')}
      onClick={onClick}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className="enter-zoom fixed right-4 bottom-4 z-40 size-14 shadow-lg sm:right-6 sm:bottom-6"
    >
      {isLoading ? (
        <Spinner className="size-6" />
      ) : (
        <MessageCircle className="size-6" />
      )}
    </Button>
  );
}
