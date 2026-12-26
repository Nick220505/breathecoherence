'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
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
  const periods = REPORT_PERIODS.map((reportPeriod) => ({
    value: reportPeriod,
    label: t(`periods.${reportPeriod}`),
  }));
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
    <form
      noValidate
      onSubmit={form.handleSubmit(handleSubmit)}
      className="flex flex-wrap items-start gap-4"
    >
      <Controller
        control={form.control}
        name="period"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="w-full sm:w-56">
            <FieldLabel htmlFor="report-period">{t('period')}</FieldLabel>
            <Select
              items={periods}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
            >
              <SelectTrigger
                id="report-period"
                ref={field.ref}
                onBlur={field.onBlur}
                className="w-full"
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? 'report-period-error' : undefined
                }
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periods.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError id="report-period-error" errors={[fieldState.error]} />
          </Field>
        )}
      />

      {selectedPeriod === 'custom' && (
        <>
          <div className="w-full sm:w-44">
            <TextField
              control={form.control}
              name="from"
              deps={['to']}
              label={t('from')}
              type="date"
            />
          </div>
          <div className="w-full sm:w-44">
            <TextField
              control={form.control}
              name="to"
              label={t('to')}
              type="date"
            />
          </div>
        </>
      )}

      <Button
        type="submit"
        disabled={isPending}
        className="w-full sm:mt-[27px] sm:w-auto"
      >
        {isPending && <Spinner />}
        {t('submit')}
      </Button>
    </form>
  );
}
