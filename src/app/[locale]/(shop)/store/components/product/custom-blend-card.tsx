import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
} from '@/features/products/constants';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

export function CustomBlendCard() {
  const t = useTranslations('CustomBlendCard');
  const locale = useLocale();

  return (
    <article className="group bg-brand-accent-900 text-brand-accent-50 relative flex h-full overflow-hidden rounded-2xl">
      <div className="relative z-10 flex max-w-[54%] flex-col items-start gap-3 py-6 pl-6 sm:max-w-[62%] sm:p-8">
        <h3 className="text-2xl leading-tight font-medium sm:text-3xl">
          <Link
            href="/store/custom-blend"
            className="focus-visible:after:ring-pollen outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-[3px] focus-visible:after:ring-inset"
          >
            {t('title')}
          </Link>
        </h3>
        <p className="text-brand-accent-100 text-sm leading-relaxed text-pretty sm:text-base">
          {t('description')}
        </p>
        <p className="font-heading mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-lg">
          <span className="tabular-nums">
            {formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale)}
          </span>
          <span className="text-pollen inline-flex items-center gap-1.5 font-medium">
            {t('cta')}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </span>
        </p>
      </div>
      <div className="absolute top-1/2 -right-20 size-60 -translate-y-1/2 overflow-hidden rounded-full sm:-right-14 sm:size-80">
        <Image
          src={CUSTOM_BLEND_IMAGE_PATH}
          alt=""
          fill
          sizes="320px"
          loading="eager"
          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      </div>
    </article>
  );
}
