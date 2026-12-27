import { useLocale, useTranslations } from 'next-intl';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ActivityLog } from '@/features/activity/schema';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface ActivityTableProps {
  entries: ActivityLog[];
}

export function ActivityTable({ entries }: Readonly<ActivityTableProps>) {
  const t = useTranslations('ActivityTable');
  const locale = useLocale();

  if (entries.length === 0)
    return <p className="text-muted-foreground text-sm">{t('empty')}</p>;

  const describeValue = (
    action: ActivityLog['action'],
    value: string | null,
  ) => {
    if (value === null) return '-';
    switch (action) {
      case 'USER_EMAIL_CHANGED':
        return value;
      case 'ORDER_STATUS_CHANGED':
      case 'RETURN_REVIEWED':
      case 'USER_ROLE_CHANGED':
      case 'USER_DELETED':
        return t.has(`values.${value}`) ? t(`values.${value}`) : value;
      case 'PRODUCT_STOCK_CHANGED':
        return t('units', { count: Number(value) });
      default:
        return formatMoney(Number(value), locale);
    }
  };

  const describeItem = ({ action, entityId, entityName }: ActivityLog) => {
    if (entityName) return entityName;
    const shortId = entityId.slice(0, 8);
    return action.startsWith('USER_')
      ? t('account', { shortId })
      : t('order', { shortId });
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('date')}</TableHead>
          <TableHead>{t('person')}</TableHead>
          <TableHead>{t('change')}</TableHead>
          <TableHead>{t('item')}</TableHead>
          <TableHead>{t('before')}</TableHead>
          <TableHead>{t('after')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell>{formatDate(entry.createdAt, locale)}</TableCell>
            <TableCell className="font-medium">{entry.staffName}</TableCell>
            <TableCell>{t(`actions.${entry.action}`)}</TableCell>
            <TableCell>{describeItem(entry)}</TableCell>
            <TableCell>
              {describeValue(entry.action, entry.previousValue)}
            </TableCell>
            <TableCell>{describeValue(entry.action, entry.newValue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
