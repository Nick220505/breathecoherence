'use client';

import { LayoutDashboard } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { hasPermission } from '@/features/auth/permissions';
import { authClient } from '@/lib/auth-client';

import { NavigationLink } from './navigation-link';

export function AdminDashboardLink() {
  const t = useTranslations('AdminDashboardLink');
  const { data: session } = authClient.useSession();
  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return null;
  }

  return (
    <NavigationLink href="/dashboard">
      <LayoutDashboard className="size-4" />
      {t('dashboard')}
    </NavigationLink>
  );
}
