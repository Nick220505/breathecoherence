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

const HEADING_CLASS_NAMES: Record<CheckoutResult, string> = {
  physical: 'bg-success text-success-foreground',
  completed: 'bg-success text-success-foreground',
  confirming: 'bg-primary/10 text-brand',
  processing: 'bg-primary/10 text-brand',
  unverified: 'bg-warning text-warning-foreground',
  incomplete: 'bg-destructive/10 text-destructive',
};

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
    <div className="enter-rise flex flex-col items-center gap-5 text-center">
      <div
        className={cn(
          'flex size-20 items-center justify-center rounded-full',
          HEADING_CLASS_NAMES[result],
        )}
      >
        <Icon className="size-9" />
      </div>
      <div className="space-y-3">
        <h1 className="text-3xl font-medium sm:text-4xl">{title}</h1>
        <p className="text-muted-foreground mx-auto max-w-lg text-pretty">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
