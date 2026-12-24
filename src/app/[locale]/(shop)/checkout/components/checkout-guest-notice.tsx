import { LogIn } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export function CheckoutGuestNotice() {
  const t = useTranslations('CheckoutGuestNotice');

  return (
    <Alert>
      <LogIn />
      <AlertTitle>{t('title')}</AlertTitle>
      <AlertDescription>
        <p>{t('description')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" asChild>
            <Link href="/login">{t('signIn')}</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/register">{t('createAccount')}</Link>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
