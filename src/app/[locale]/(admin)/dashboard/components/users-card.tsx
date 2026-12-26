import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { userService } from '@/features/users/service';

import { StatCard } from './stat-card';

export async function UsersCard() {
  const t = await getTranslations('UsersCard');
  const userCount = await userService.getCount();

  return <StatCard label={t('usersLabel')} value={userCount} icon={Users} />;
}
