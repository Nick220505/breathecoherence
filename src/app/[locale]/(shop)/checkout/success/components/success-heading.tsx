import { AlertCircle, Check, Clock, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RESERVATION_DAYS } from '@/features/orders/constants';
import { cn } from '@/lib/utils';

export type CheckoutResult =
  | 'physical'
  | 'confirming'
  | 'processing'
  | 'incomplete'
  | 'unverified'
  | 'completed';

interface SuccessHeadingProps {
  result: CheckoutResult;
}

export function SuccessHeading({ result }: Readonly<SuccessHeadingProps>) {
  const t = useTranslations('SuccessHeading');
  const headings = {
    physical: {
      Icon: Check,
      title: t('physicalTitle'),
      subtitle: t('physicalSubtitle', { days: RESERVATION_DAYS }),
    },
    confirming: {
      Icon: Clock,
      title: t('confirmingTitle'),
      subtitle: t('confirmingSubtitle'),
    },
    processing: {
      Icon: Clock,
      title: t('processingTitle'),
      subtitle: t('processingSubtitle'),
    },
    incomplete: {
      Icon: X,
      title: t('incompleteTitle'),
      subtitle: t('incompleteSubtitle'),
    },
    unverified: {
      Icon: AlertCircle,
      title: t('unverifiedTitle'),
      subtitle: t('unverifiedSubtitle'),
    },
    completed: { Icon: Check, title: t('title'), subtitle: t('subtitle') },
  };
  const { Icon, title, subtitle } = headings[result];

  return (
    <div className="mb-12 flex flex-col items-center justify-center text-center">
      <div
        className={cn(
          'mb-6 flex h-24 w-24 items-center justify-center rounded-full',
          result === 'incomplete'
            ? 'bg-destructive text-destructive-foreground'
            : 'bg-primary text-primary-foreground',
        )}
      >
        <Icon className="h-12 w-12" />
      </div>
      <h1 className="text-brand-gradient text-4xl font-bold">{title}</h1>
      <p className="text-muted-foreground mt-4 max-w-lg">{subtitle}</p>
    </div>
  );
}
