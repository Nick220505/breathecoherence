import { getLocale, getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { dashboardService } from '@/features/dashboard/service';
import { redirect } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

import { RevenueChart } from './components/revenue-chart';
import { SalesHistoryTable } from './components/sales-history-table';

export async function generateMetadata() {
  const t = await getTranslations('ReportsPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
  };
}

export default async function ReportsPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (session?.user?.role !== 'ADMIN' && session?.user?.role !== 'EMPLOYEE') {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('ReportsPage');
  const report = await dashboardService.getReportData();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t('title')}</h1>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('totalRevenue')}</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">
            {formatMoney(report.totalRevenueCents, locale)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('totalTax')}</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">
            {formatMoney(report.totalTaxCents, locale)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('revenueByCategory')}</CardTitle>
        </CardHeader>
        <CardContent>
          <RevenueChart data={report.dailyRevenue} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('salesHistory')}</CardTitle>
        </CardHeader>
        <CardContent>
          <SalesHistoryTable rows={report.salesHistory} />
        </CardContent>
      </Card>
    </div>
  );
}
