import { MessageCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { chatBotVariants, pulseAnimation } from './animations';

interface ChatButtonProps {
  onClick: () => void;
}

export function ChatButton({ onClick }: ChatButtonProps) {
  const t = useTranslations('ChatButton');

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={chatBotVariants}
      className="fixed right-4 bottom-4 z-50"
    >
      <motion.div animate={pulseAnimation}>
        <Button
          variant="brand"
          aria-label={t('open')}
          onClick={onClick}
          className="hover:shadow-brand-500/20 h-14 w-14 rounded-full shadow-lg transition-shadow duration-300"
        >
          <MessageCircle className="h-6 w-6" />
        </Button>
      </motion.div>
    </motion.div>
  );
}
