import { useTranslations } from 'next-intl';
import ReactMarkdown from 'react-markdown';

import type { Message } from '@/features/chat/types';
import { cn } from '@/lib/utils';

import { ProductRecommendation } from './product-recommendation';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const t = useTranslations('ChatMessage');
  const isAssistant = message.role === 'assistant';

  return (
    <div
      className={cn(
        'enter-rise flex flex-col',
        isAssistant ? 'items-start' : 'items-end',
      )}
    >
      <div
        className={cn(
          'rounded-2xl px-4 py-3',
          message.products?.length ? 'w-full' : 'max-w-[85%]',
          isAssistant
            ? 'bg-muted text-foreground rounded-bl-md'
            : 'bg-primary text-primary-foreground rounded-br-md',
        )}
      >
        <div className="space-y-2 wrap-break-word [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
          <ReactMarkdown disallowedElements={['img']}>
            {message.content}
          </ReactMarkdown>
        </div>
        {message.products && message.products.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium">{t('recommendedProducts')}</p>
            {message.products.map((product) => (
              <ProductRecommendation key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
