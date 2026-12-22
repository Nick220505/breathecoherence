import { TrendingUp } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';

import { SalesOverviewBarChart } from './sales-overview-bar-chart';

export async function SalesOverviewChart() {
  const t = await getTranslations('SalesOverviewChart');
  const salesData = await dashboardService.getSalesOverviewData();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{t('title')}</CardTitle>
        <TrendingUp className="text-muted-foreground h-4 w-4" />
      </CardHeader>
      <CardContent>
        <SalesOverviewBarChart data={salesData} />
      </CardContent>
    </Card>
  );
}
