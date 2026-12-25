'use client';

import { LayoutDashboard } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import { hasPermission } from '@/features/auth/permissions';
import { Link } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function AdminDashboardLink() {
  const t = useTranslations('AdminDashboardLink');
  const { data: session } = authClient.useSession();
  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return null;
  }

  return (
    <div>
      <Link
        href="/dashboard"
        className={cn(
          buttonVariants({ variant: 'ghost' }),
          'hover:bg-primary/10 flex w-full items-center justify-start gap-2 transition-colors duration-300 md:w-auto',
        )}
      >
        <LayoutDashboard className="h-4 w-4" />
        {t('dashboard')}
      </Link>
    </div>
  );
}
