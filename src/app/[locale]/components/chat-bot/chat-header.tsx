import { MessageSquarePlus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';

interface ChatHeaderProps {
  titleId: string;
  onClose: () => void;
  onNewConversation: () => void;
}

export function ChatHeader({
  titleId,
  onClose,
  onNewConversation,
}: ChatHeaderProps) {
  const t = useTranslations('ChatHeader');

  return (
    <div className="flex items-center justify-between gap-2 border-b py-3 pr-3 pl-4">
      <div className="flex items-center gap-3">
        <BrandMark className="text-brand size-8" />
        <h2 id={titleId} className="font-medium">
          {t('title')}
        </h2>
      </div>
      <div className="flex shrink-0 items-center">
        <Button
          variant="ghost"
          size="icon"
          onClick={onNewConversation}
          aria-label={t('newConversation')}
          title={t('newConversation')}
        >
          <MessageSquarePlus />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t('close')}
          title={t('close')}
        >
          <X />
        </Button>
      </div>
    </div>
  );
}
