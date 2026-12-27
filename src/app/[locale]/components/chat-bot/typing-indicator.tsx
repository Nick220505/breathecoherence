import { useTranslations } from 'next-intl';

export function TypingIndicator() {
  const t = useTranslations('TypingIndicator');

  return (
    <div className="enter-rise flex justify-start">
      <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <div className="bg-brand size-2 rounded-full motion-safe:animate-pulse" />
            <div className="bg-brand animation-delay-200 size-2 rounded-full motion-safe:animate-pulse" />
            <div className="bg-brand animation-delay-400 size-2 rounded-full motion-safe:animate-pulse" />
          </div>
          <span className="text-muted-foreground text-sm">{t('typing')}</span>
        </div>
      </div>
    </div>
  );
}
