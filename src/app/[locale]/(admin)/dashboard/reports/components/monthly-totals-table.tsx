import { getLocale, getTranslations } from 'next-intl/server';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { MonthlyReportTotals } from '@/features/dashboard/types';
import { formatMonth } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface MonthlyTotalsTableProps {
  rows: MonthlyReportTotals[];
}

export async function MonthlyTotalsTable({
  rows,
}: Readonly<MonthlyTotalsTableProps>) {
  const locale = await getLocale();
  const t = await getTranslations('MonthlyTotalsTable');

  return (
    <Table aria-label={t('tableLabel')} className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>{t('month')}</TableHead>
          <TableHead className="text-right">{t('subtotal')}</TableHead>
          <TableHead className="text-right">{t('tax')}</TableHead>
          <TableHead className="text-right">{t('total')}</TableHead>
          <TableHead className="text-right">{t('appointments')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.month}>
            <TableCell>{formatMonth(row.month, locale)}</TableCell>
            <TableCell className="text-right">
              {formatMoney(row.subtotalCents, locale)}
            </TableCell>
            <TableCell className="text-right">
              {formatMoney(row.taxCents, locale)}
            </TableCell>
            <TableCell className="text-right font-medium">
              {formatMoney(row.totalCents, locale)}
            </TableCell>
            <TableCell className="text-right">
              {formatMoney(row.appointmentsCents, locale)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
