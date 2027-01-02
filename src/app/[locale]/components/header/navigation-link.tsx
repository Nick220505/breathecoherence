'use client';

import { Link, usePathname } from '@/i18n/navigation';

import { getNavigationLinkClassName } from './navigation-styles';

interface NavigationLinkProps {
  href: '/store' | '/therapeutic-appointments' | '/dashboard';
  children: React.ReactNode;
}

export function NavigationLink({
  href,
  children,
}: Readonly<NavigationLinkProps>) {
  const isActive = usePathname().startsWith(href);

  return (
    <Link
      href={href}
      aria-current={isActive ? 'true' : undefined}
      className={getNavigationLinkClassName(isActive)}
    >
      {children}
    </Link>
  );
}
