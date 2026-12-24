import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import ReactMarkdown from 'react-markdown';

import type { Message } from '@/features/chat/types';
import { cn } from '@/lib/utils';

import { messageVariants } from './animations';
import { ProductRecommendation } from './product-recommendation';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const t = useTranslations('ChatMessage');
  const isAssistant = message.role === 'assistant';

  return (
    <motion.div
      key={message.id}
      variants={messageVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        'mb-4 flex flex-col',
        isAssistant ? 'items-start' : 'items-end',
      )}
    >
      <div
        className={cn(
          'rounded-lg p-3',
          message.products?.length ? 'w-full' : 'max-w-[80%]',
          isAssistant
            ? 'bg-secondary text-secondary-foreground'
            : 'bg-primary text-primary-foreground',
        )}
      >
        <div className="space-y-2 wrap-break-word [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>
        {message.products && message.products.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="font-semibold">{t('recommendedProducts')}</p>
            {message.products.map((product) => (
              <ProductRecommendation key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
