'use client';

import { useEffect, useRef } from 'react';
import {
  BarChart3,
  Folder,
  History,
  Home,
  Package,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { hasPermission } from '@/features/auth/permissions';
import { Link, usePathname } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

interface NavItem {
  href: React.ComponentProps<typeof Link>['href'];
  label: string;
  icon: React.ElementType;
  exact?: boolean;
}

export function SidebarNav() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const t = useTranslations('SidebarNav');
  const { data: session } = authClient.useSession();
  const role = session?.user.role;

  useEffect(() => {
    const nav = navRef.current;
    const currentLink = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && currentLink) nav.scrollLeft = currentLink.offsetLeft - 16;
  }, [pathname, role]);

  const navItems: NavItem[] = [
    { href: '/dashboard', label: t('dashboard'), icon: Home, exact: true },
    { href: '/dashboard/products', label: t('products'), icon: Package },
    { href: '/dashboard/categories', label: t('categories'), icon: Folder },
    { href: '/dashboard/orders', label: t('orders'), icon: ShoppingCart },
    { href: '/dashboard/reports', label: t('reports'), icon: BarChart3 },
  ];

  if (hasPermission(role, { user: ['update'] })) {
    navItems.push({
      href: '/dashboard/users',
      label: t('users'),
      icon: Users,
    });
  }
  if (hasPermission(role, { activity: ['view'] })) {
    navItems.push({
      href: '/dashboard/activity',
      label: t('activity'),
      icon: History,
    });
  }

  return (
    <nav
      ref={navRef}
      aria-label={t('label')}
      className="relative flex gap-1 p-2 text-sm font-medium max-md:overflow-x-auto md:flex-col md:p-4"
    >
      {navItems.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : typeof item.href === 'string' && pathname.startsWith(item.href);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'text-muted-foreground hover:bg-muted hover:text-foreground flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 transition-colors',
              isActive &&
                'bg-secondary text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground',
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
