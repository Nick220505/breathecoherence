'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface DashboardErrorProps {
  error: unknown;
  retry: () => void;
}

export default function DashboardError({
  retry,
}: Readonly<DashboardErrorProps>) {
  const t = useTranslations('DashboardError');

  return (
    <div className="container mx-auto px-4 py-8">
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={retry} variant="outline">
            {t('tryAgain')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
