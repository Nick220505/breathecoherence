'use client';

import { useLocale, useTranslations } from 'next-intl';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { SalesHistoryRow } from '@/features/dashboard/types';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface SalesHistoryTableProps {
  rows: SalesHistoryRow[];
}

export function SalesHistoryTable({ rows }: Readonly<SalesHistoryTableProps>) {
  const locale = useLocale();
  const t = useTranslations('SalesHistoryTable');

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('date')}</TableHead>
          <TableHead>{t('sale')}</TableHead>
          <TableHead>{t('category')}</TableHead>
          <TableHead className="text-right">{t('subtotal')}</TableHead>
          <TableHead className="text-right">{t('tax')}</TableHead>
          <TableHead className="text-right">{t('total')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={`${row.id}-${row.date}-${row.description}`}>
            <TableCell>
              {formatDate(`${row.date}T12:00:00Z`, locale, { withTime: false })}
            </TableCell>
            <TableCell>
              <div>
                {row.category === 'therapeuticAppointments'
                  ? t('appointmentCount', { count: row.quantity })
                  : row.description}
              </div>
              {row.customerEmail && (
                <div className="text-muted-foreground text-xs">
                  {row.customerEmail}
                </div>
              )}
            </TableCell>
            <TableCell>
              {row.category === 'essences'
                ? t('essences')
                : row.category === 'geometry'
                  ? t('geometry')
                  : t('appointments')}
            </TableCell>
            <TableCell className="text-right">
              {formatMoney(row.subtotalCents, locale)}
            </TableCell>
            <TableCell className="text-right">
              {formatMoney(row.taxCents, locale)}
            </TableCell>
            <TableCell className="text-right font-medium">
              {formatMoney(row.totalCents, locale)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
