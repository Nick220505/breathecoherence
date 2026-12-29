import { getLocale, getTranslations } from 'next-intl/server';

import { BrandMark } from '@/components/brand-mark';
import { getCategoryHref } from '@/features/categories/category-link';
import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';
import { Link } from '@/i18n/navigation';
import { getCurrentYear } from '@/lib/current-year';
import { COMPANY_NAME } from '@/lib/site';

export async function Footer() {
  const locale = await getLocale();
  const t = await getTranslations('Footer');
  const currentYear = await getCurrentYear();

  const groups = [
    {
      title: t('shop.title'),
      links: [
        { name: t('shop.all'), href: '/store' },
        {
          name: t('shop.sacredGeometry'),
          href: getCategoryHref(locale, SACRED_GEOMETRY_SLUG),
        },
        {
          name: t('shop.flowerEssences'),
          href: getCategoryHref(locale, FLOWER_ESSENCE_SLUG),
        },
        { name: t('shop.customBlend'), href: '/store/custom-blend' },
      ],
    },
    {
      title: t('discover.title'),
      links: [
        {
          name: t('discover.aboutEssences'),
          href: '/store/flower-essences',
        },
        {
          name: t('discover.appointments'),
          href: '/therapeutic-appointments',
        },
      ],
    },
    {
      title: t('account.title'),
      links: [
        { name: t('account.profile'), href: '/account' },
        { name: t('account.orders'), href: '/account/orders' },
      ],
    },
  ] as const;

  return (
    <footer className="bg-brand-accent-950 text-brand-accent-100">
      <div className="page-container py-14">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div className="space-y-4">
            <Link
              href="/"
              aria-label={COMPANY_NAME}
              className="focus-visible:ring-pollen inline-flex items-center gap-3 rounded-lg text-white outline-none focus-visible:ring-2"
            >
              <BrandMark className="text-pollen h-16 w-auto" />
              <span
                aria-hidden="true"
                className="font-heading text-2xl font-medium"
              >
                {COMPANY_NAME}
              </span>
            </Link>
            <p className="max-w-xs text-pretty">{t('description')}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {groups.map(({ title, links }) => (
              <nav key={title} aria-label={title} className="space-y-3">
                <h2 className="font-medium text-white">{title}</h2>
                <ul className="space-y-1">
                  {links.map(({ name, href }) => (
                    <li key={name}>
                      <Link
                        href={href}
                        className="focus-visible:ring-pollen inline-block rounded-sm py-1 transition-colors outline-none hover:text-white hover:underline hover:underline-offset-4 focus-visible:ring-2"
                      >
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="border-brand-accent-800 mt-12 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t pt-6 text-sm">
          <p>
            © {currentYear} {COMPANY_NAME}. {t('rights')}
          </p>
          <Link
            href="/privacy"
            className="focus-visible:ring-pollen rounded-sm outline-none hover:text-white hover:underline hover:underline-offset-4 focus-visible:ring-2"
          >
            {t('privacy')}
          </Link>
        </div>
      </div>
    </footer>
  );
}
