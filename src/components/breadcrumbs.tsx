import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/navigation';

interface BreadcrumbsProps {
  links: { name: string; href: React.ComponentProps<typeof Link>['href'] }[];
  current: string;
}

export function Breadcrumbs({ links, current }: Readonly<BreadcrumbsProps>) {
  const t = useTranslations('Breadcrumbs');

  return (
    <nav aria-label={t('label')}>
      <ol className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm">
        {links.map(({ name, href }) => (
          <li key={name} className="flex items-center gap-1.5">
            <Link
              href={href}
              className="hover:text-foreground focus-visible:ring-ring/50 rounded-sm py-1 transition-colors outline-none focus-visible:ring-[3px]"
            >
              {name}
            </Link>
            <ChevronRight className="size-3.5" />
          </li>
        ))}
        <li aria-current="page" className="text-foreground">
          {current}
        </li>
      </ol>
    </nav>
  );
}
