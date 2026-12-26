import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';
import { Link } from '@/i18n/navigation';
import { getCurrentYear } from '@/lib/current-year';

export async function Footer() {
  const t = await getTranslations('Footer');
  const currentYear = await getCurrentYear();

  return (
    <footer className="bg-background/80 border-t backdrop-blur-xs">
      <div className="container mx-auto py-3 pr-20 pl-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link href="/" className="flex items-center">
              <Image
                src="/images/BC-logo-transp-120.png"
                alt="Breathe Coherence"
                width={120}
                height={120}
                className="h-[60px] w-[60px] dark:invert"
              />
            </Link>
            <span className="text-muted-foreground text-sm">
              © {currentYear} Breathe Coherence. {t('rights')}
            </span>
          </div>

          <div className="flex items-center gap-6">
            <Link
              href={{
                pathname: '/store',
                query: { category: SACRED_GEOMETRY_SLUG },
              }}
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
            >
              {t('nav.sacredGeometry')}
            </Link>
            <Link
              href={{
                pathname: '/store',
                query: { category: FLOWER_ESSENCE_SLUG },
              }}
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
            >
              {t('nav.flowerEssences')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
