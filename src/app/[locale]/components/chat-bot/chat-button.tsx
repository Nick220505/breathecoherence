import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface ChatButtonProps {
  onClick: () => void;
  onIntent?: () => void;
  isLoading?: boolean;
  /** Puts the keyboard here when the button appears. */
  shouldTakeFocus?: boolean;
}

export function ChatButton({
  onClick,
  onIntent,
  isLoading = false,
  shouldTakeFocus = false,
}: ChatButtonProps) {
  const t = useTranslations('ChatButton');

  return (
    <Button
      aria-label={isLoading ? t('opening') : t('open')}
      autoFocus={shouldTakeFocus}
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
