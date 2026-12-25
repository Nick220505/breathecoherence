import { getLocale, getTranslations } from 'next-intl/server';

import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { dashboardService } from '@/features/dashboard/service';
import {
  reportFilterSchema,
  type ReportFilter,
} from '@/features/dashboard/validators';
import { redirect } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { MonthlyTotalsTable } from './components/monthly-totals-table';
import { ReportPeriodForm } from './components/report-period-form';
import { RevenueChart } from './components/revenue-chart';
import { SalesHistoryTable } from './components/sales-history-table';
import { ServiceDemandChart } from './components/service-demand-chart';

const DEFAULT_REPORT_FILTER: ReportFilter = { period: 'last-12-months' };

interface ReportsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata() {
  const t = await getTranslations('ReportsPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
  };
}

export default async function ReportsPage({
  searchParams,
}: Readonly<ReportsPageProps>) {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('ReportsPage');
  const resolvedSearchParams = await searchParams;
  const { success, data } = reportFilterSchema.safeParse(
    resolvedSearchParams.period === undefined
      ? DEFAULT_REPORT_FILTER
      : resolvedSearchParams,
  );
  const filter = success ? data : DEFAULT_REPORT_FILTER;
  const [report, serviceDemand] = await Promise.all([
    dashboardService.getReportData(filter, locale),
    dashboardService.getServiceDemandData(),
  ]);

  const formatDay = (date: string) =>
    formatDate(`${date}T12:00:00Z`, locale, { withTime: false });

  const figures = [
    {
      title: t('incomeBeforeTax'),
      cents: report.totals.subtotalCents,
      description: t('incomeBeforeTaxDescription'),
    },
    {
      title: t('taxCollected'),
      cents: report.totals.taxCents,
      description: t('taxCollectedDescription'),
    },
    {
      title: t('totalWithTax'),
      cents: report.totals.totalCents,
      description: t('totalWithTaxDescription'),
    },
    {
      title: t('bookedAppointments'),
      cents: report.totals.appointmentsCents,
      description: t('bookedAppointmentsDescription'),
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t('title')}</h1>

      <Card>
        <CardHeader>
          <CardTitle>{t('serviceDemand')}</CardTitle>
          <CardDescription>{t('serviceDemandDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ServiceDemandChart data={serviceDemand} />
        </CardContent>
      </Card>

      <h2 className="text-2xl font-bold">{t('incomeAndTax')}</h2>

      {!success && (
        <Alert variant="destructive">
          <AlertDescription>{t('invalidPeriod')}</AlertDescription>
        </Alert>
      )}

      <ReportPeriodForm
        period={filter.period}
        dateRange={{ startDate: report.startDate, endDate: report.endDate }}
      />
      <p className="text-muted-foreground text-sm">
        {t('coveredDates', {
          startDate: formatDay(report.startDate),
          endDate: formatDay(report.endDate),
        })}
      </p>
      <p className="text-muted-foreground text-sm">{t('orderDateNotice')}</p>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {figures.map(({ title, cents, description }) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-3xl font-bold">{formatMoney(cents, locale)}</p>
              <p className="text-muted-foreground text-sm">{description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('monthlyTotals')}</CardTitle>
        </CardHeader>
        <CardContent>
          <MonthlyTotalsTable rows={report.monthlyTotals} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('revenueByCategory')}</CardTitle>
          <CardDescription>{t('revenueByCategoryDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <RevenueChart
            data={report.revenueChart}
            categories={report.categories}
          />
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
