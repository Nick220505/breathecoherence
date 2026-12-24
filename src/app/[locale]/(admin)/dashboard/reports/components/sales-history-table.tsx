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

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        {t('noSales')}
      </p>
    );
  }

  return (
    <Table aria-label={t('tableLabel')} className="tabular-nums">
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
          <TableRow key={row.id}>
            <TableCell>
              {formatDate(`${row.date}T12:00:00Z`, locale, { withTime: false })}
            </TableCell>
            <TableCell>
              <div>
                {row.type === 'APPOINTMENTS'
                  ? t('appointmentCount', { count: row.quantity })
                  : t('productLine', {
                      quantity: row.quantity,
                      product: row.customBlendEssenceNames
                        ? t('customBlend', {
                            essences: row.customBlendEssenceNames.join(', '),
                          })
                        : row.description,
                    })}
              </div>
              {row.customerEmail && (
                <div className="text-muted-foreground text-xs">
                  {row.customerEmail}
                </div>
              )}
            </TableCell>
            <TableCell>
              {row.type === 'APPOINTMENTS'
                ? t('appointments')
                : (row.categoryName ?? t('uncategorized'))}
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
