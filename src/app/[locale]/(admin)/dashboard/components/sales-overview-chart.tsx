import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';

import { SalesOverviewBarChart } from './sales-overview-bar-chart';

export async function SalesOverviewChart() {
  const t = await getTranslations('SalesOverviewChart');
  const salesData = await dashboardService.getSalesOverviewData();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <SalesOverviewBarChart data={salesData} />
      </CardContent>
    </Card>
  );
}
