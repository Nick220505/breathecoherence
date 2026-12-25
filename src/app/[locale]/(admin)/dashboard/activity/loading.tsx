import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default async function ActivityLoading() {
  const t = await getTranslations('ActivityLoading');

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="bg-muted h-6 w-full animate-pulse rounded"
          />
        ))}
      </CardContent>
    </Card>
  );
}
