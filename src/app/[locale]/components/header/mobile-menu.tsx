'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

import { LanguageToggle } from './language-toggle';
import { ThemeToggle } from './theme-toggle';

interface MobileMenuProps {
  navigationItems: React.ReactNode;
}

export function MobileMenu({ navigationItems }: Readonly<MobileMenuProps>) {
  const t = useTranslations('MobileMenu');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeAfterLink = (event: React.MouseEvent) => {
    if (event.target instanceof Element && event.target.closest('a'))
      setIsMobileMenuOpen(false);
  };

  return (
    <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={t('open')}
          />
        }
      >
        <Menu className="size-6" />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full gap-2 overflow-y-auto sm:max-w-sm"
      >
        <SheetHeader>
          <SheetTitle>{t('title')}</SheetTitle>
          <SheetDescription className="sr-only">
            {t('description')}
          </SheetDescription>
        </SheetHeader>
        <div className="px-2" onClick={closeAfterLink}>
          {navigationItems}
        </div>
        <div className="mx-5 mt-4 flex items-center gap-2 border-t pt-4 sm:hidden">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
