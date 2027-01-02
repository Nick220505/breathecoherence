import { Suspense } from 'react';

import { CartButton } from './cart-button';
import { LanguageToggle } from './language-toggle';
import { LanguageToggleLoading } from './language-toggle-loading';
import { LocaleSaver } from './locale-saver';
import { Logo } from './logo';
import { MobileMenu } from './mobile-menu';
import { NavigationCategories } from './navigation-categories';
import { NavigationItems } from './navigation-items';
import { NotificationBell } from './notification-bell';
import { SessionRefresher } from './session-refresher';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

export function Header() {
  return (
    <header className="bg-background/90 sticky top-0 z-50 border-b backdrop-blur-md">
      <Suspense>
        <SessionRefresher />
      </Suspense>
      <LocaleSaver />
      <div className="page-container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <div className="hidden lg:block">
            <NavigationItems />
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-1 sm:flex">
            <Suspense fallback={<LanguageToggleLoading />}>
              <LanguageToggle />
            </Suspense>
            <ThemeToggle />
          </div>
          <NotificationBell />
          <UserMenu />
          <CartButton />
          <MobileMenu
            navigationItems={
              <NavigationItems categories={<NavigationCategories />} />
            }
          />
        </div>
      </div>
    </header>
  );
}
