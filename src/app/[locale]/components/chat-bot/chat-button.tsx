import { MessageCircle } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

import { chatBotVariants, pulseAnimation } from './animations';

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
    <m.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={chatBotVariants}
      className="fixed right-4 bottom-4 z-50"
    >
      <m.div animate={pulseAnimation}>
        <Button
          variant="brand"
          aria-label={isLoading ? t('opening') : t('open')}
          onClick={onClick}
          onPointerEnter={onIntent}
          onFocus={onIntent}
          className="hover:shadow-brand-500/20 h-14 w-14 rounded-full shadow-lg transition-shadow duration-300"
        >
          {isLoading ? (
            <Spinner className="size-6" />
          ) : (
            <MessageCircle className="size-6" />
          )}
        </Button>
      </m.div>
    </m.div>
  );
}
