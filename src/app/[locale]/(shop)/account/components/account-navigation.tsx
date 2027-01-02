'use client';

import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export function AccountNavigation() {
  const t = useTranslations('AccountNavigation');
  const pathname = usePathname();
  const isOrders = pathname.startsWith('/account/orders');
  const links = [
    { href: '/account', name: t('settings'), isCurrent: !isOrders },
    { href: '/account/orders', name: t('orders'), isCurrent: isOrders },
  ] as const;

  return (
    <nav aria-label={t('label')} className="border-b">
      <ul className="flex gap-6">
        {links.map(({ href, name, isCurrent }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'focus-visible:ring-ring/50 -mb-px flex h-12 items-center rounded-t-md border-b-2 font-medium transition-colors outline-none focus-visible:ring-[3px]',
                isCurrent
                  ? 'border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground border-transparent',
              )}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
