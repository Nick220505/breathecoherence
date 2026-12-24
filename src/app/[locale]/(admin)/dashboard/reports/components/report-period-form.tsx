'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FIRST_REPORT_DATE,
  REPORT_PERIODS,
} from '@/features/dashboard/constants';
import type { ReportDateRange } from '@/features/dashboard/types';
import {
  reportFilterSchema,
  type ReportFilter,
} from '@/features/dashboard/validators';
import { useRouter } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';

interface ReportPeriodFormProps {
  period: ReportFilter['period'];
  dateRange: ReportDateRange;
}

export function ReportPeriodForm({
  period,
  dateRange,
}: Readonly<ReportPeriodFormProps>) {
  const locale = useLocale();
  const t = useTranslations('ReportPeriodForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const values = { period, from: dateRange.startDate, to: dateRange.endDate };
  const form = useForm({
    resolver: zodResolver(reportFilterSchema, {
      error: (issue) => {
        if (issue.code === 'invalid_format') return t('validation.date');
        if (issue.path?.[0] === 'from') {
          return t('validation.from', {
            date: formatDate(`${FIRST_REPORT_DATE}T12:00:00Z`, locale, {
              withTime: false,
            }),
          });
        }
        if (issue.path?.[0] === 'to') return t('validation.to');
      },
    }),
    defaultValues: values,
    values,
  });
  const selectedPeriod = useWatch({ control: form.control, name: 'period' });

  const handleSubmit = (filter: ReportFilter) => {
    startTransition(() => {
      router.push(
        { pathname: '/dashboard/reports', query: filter },
        { scroll: false },
      );
    });
  };

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(handleSubmit)}
        className="flex flex-wrap items-start gap-4"
      >
        <FormField
          control={form.control}
          name="period"
          render={({ field }) => (
            <FormItem className="w-full sm:w-56">
              <FormLabel>{t('period')}</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {REPORT_PERIODS.map((reportPeriod) => (
                    <SelectItem key={reportPeriod} value={reportPeriod}>
                      {t(`periods.${reportPeriod}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedPeriod === 'custom' && (
          <>
            <FormField
              control={form.control}
              name="from"
              render={({ field }) => (
                <FormItem className="w-full sm:w-44">
                  <FormLabel>{t('from')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="to"
              render={({ field }) => (
                <FormItem className="w-full sm:w-44">
                  <FormLabel>{t('to')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}

        <Button
          type="submit"
          disabled={isPending}
          className="w-full sm:mt-[22px] sm:w-auto"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('submit')}
        </Button>
      </form>
    </Form>
  );
}
