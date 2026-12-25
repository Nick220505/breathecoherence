import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { userService } from '@/features/users/service';

export async function UsersCard() {
  const t = await getTranslations('UsersCard');
  const userCount = await userService.getCount();

  return (
    <div className="bg-card flex items-center justify-center gap-6 rounded-lg border p-6 shadow-sm transition-all hover:shadow-md max-[475px]:flex-col max-[475px]:gap-3">
      <div className="bg-brand-100 dark:bg-brand-900/20 flex h-12 w-12 items-center justify-center rounded-full">
        <Users className="text-brand-600 dark:text-brand-400 h-6 w-6" />
      </div>
      <div className="text-center">
        <div className="text-3xl font-bold">{userCount}</div>
        <div className="text-muted-foreground text-sm font-medium">
          {t('usersLabel')}
        </div>
      </div>
    </div>
  );
}
