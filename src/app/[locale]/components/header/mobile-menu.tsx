'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { motion } from 'motion/react';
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

  return (
    <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
      <SheetTrigger asChild>
        <motion.div
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="md:hidden"
        >
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-primary/10 transition-colors duration-300"
            aria-label={t('open')}
          >
            <Menu className="h-6 w-6" />
          </Button>
        </motion.div>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="bg-background/95 fixed h-full w-full max-w-[300px] overflow-y-auto pb-20 backdrop-blur-lg sm:max-w-[400px]"
      >
        <SheetHeader>
          <SheetTitle className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-2xl font-bold text-transparent">
            {t('title')}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {t('description')}
          </SheetDescription>
        </SheetHeader>
        <div className="mt-8 flex flex-col space-y-4">
          {navigationItems}
          <div className="flex flex-col space-y-4 border-t pt-4 sm:hidden">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
