import { useTranslations } from 'next-intl';

export function TypingIndicator() {
  const t = useTranslations('TypingIndicator');

  return (
    <div className="enter-rise flex justify-start">
      <div className="bg-secondary max-w-[85%] rounded-2xl p-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <div className="bg-brand-500 h-2 w-2 rounded-full motion-safe:animate-pulse" />
            <div className="bg-brand-500 animation-delay-200 h-2 w-2 rounded-full motion-safe:animate-pulse" />
            <div className="bg-brand-500 animation-delay-400 h-2 w-2 rounded-full motion-safe:animate-pulse" />
          </div>
          <span className="text-muted-foreground text-sm">{t('typing')}</span>
        </div>
      </div>
    </div>
  );
}
