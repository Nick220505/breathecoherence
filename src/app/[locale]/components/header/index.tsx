import { Suspense } from 'react';

import { CartButton } from './cart-button';
import { LanguageToggle } from './language-toggle';
import { LanguageToggleLoading } from './language-toggle-loading';
import { LocaleSaver } from './locale-saver';
import { Logo } from './logo';
import { MobileMenu } from './mobile-menu';
import { NavigationItems } from './navigation-items';
import { NotificationBell } from './notification-bell';
import { SessionRefresher } from './session-refresher';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

export function Header() {
  return (
    <header className="bg-background/80 fixed top-0 right-0 left-0 z-50 border-b backdrop-blur-lg">
      <Suspense>
        <SessionRefresher />
      </Suspense>
      <LocaleSaver />
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex items-center space-x-8">
          <Logo />
          <div className="hidden space-x-4 md:flex">
            <NavigationItems />
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <CartButton />
          <NotificationBell />

          <div className="hidden items-center space-x-4 sm:flex">
            <Suspense fallback={<LanguageToggleLoading />}>
              <LanguageToggle />
            </Suspense>
            <ThemeToggle />
          </div>

          <UserMenu />
          <MobileMenu navigationItems={<NavigationItems />} />
        </div>
      </div>
    </header>
  );
}
