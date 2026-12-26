import { ShoppingCart, User } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { OrderStateBadge } from '@/components/order-state-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';
import { formatMoney } from '@/lib/money';

export async function RecentActivityChart() {
  const t = await getTranslations('RecentActivityChart');
  const locale = await getLocale();
  const activityData = await dashboardService.getRecentActivityData();

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const activityDate = new Date(date);
    const diffInHours = Math.floor(
      (now.getTime() - activityDate.getTime()) / (1000 * 60 * 60),
    );

    if (diffInHours < 1) {
      return t('timeAgo.justNow');
    } else if (diffInHours < 24) {
      return t('timeAgo.hoursAgo', { hours: diffInHours });
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return t('timeAgo.daysAgo', { days: diffInDays });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {activityData.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {t('noActivity')}
          </p>
        ) : (
          <ul className="-my-3 divide-y">
            {activityData.map((activity, index) => {
              const Icon = activity.type === 'order' ? ShoppingCart : User;

              return (
                <li
                  key={`${activity.type}-${activity.id}-${index}`}
                  className="flex items-start gap-3 py-3 text-sm"
                >
                  <div className="bg-secondary text-secondary-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
                    <Icon className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">
                        {activity.type === 'order'
                          ? t('newOrder')
                          : t('newUser')}
                      </p>
                      <p className="text-muted-foreground shrink-0 text-xs">
                        {formatTimeAgo(activity.createdAt)}
                      </p>
                    </div>

                    <p className="text-muted-foreground truncate">
                      {activity.type === 'user'
                        ? t('userJoined', { email: activity.actorEmail ?? '' })
                        : activity.actorEmail
                          ? t('orderFrom', { email: activity.actorEmail })
                          : t('guestOrder')}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      {activity.order && (
                        <OrderStateBadge order={activity.order} />
                      )}
                      {activity.amountCents && (
                        <p className="font-medium tabular-nums">
                          {formatMoney(activity.amountCents, locale)}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
