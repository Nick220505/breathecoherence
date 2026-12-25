import { Bot, MessageSquarePlus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface ChatHeaderProps {
  onClose: () => void;
  onNewConversation: () => void;
}

export function ChatHeader({ onClose, onNewConversation }: ChatHeaderProps) {
  const t = useTranslations('ChatHeader');

  return (
    <div className="enter-from-top animation-delay-200 bg-brand-gradient flex items-center justify-between border-b p-4 text-white">
      <div className="flex items-center gap-2">
        <Bot className="h-5 w-5 shrink-0" />
        <h2 className="font-semibold">{t('title')}</h2>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 transition-colors duration-200 hover:bg-white/20"
          onClick={onNewConversation}
          title={t('newConversation')}
        >
          <MessageSquarePlus className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 transition-colors duration-200 hover:bg-white/20"
          onClick={onClose}
          title={t('close')}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
