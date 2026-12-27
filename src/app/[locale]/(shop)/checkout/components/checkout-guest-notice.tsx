import { LogIn } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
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
          <Link href="/login" className={buttonVariants({ size: 'sm' })}>
            {t('signIn')}
          </Link>
          <Link
            href="/register"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            {t('createAccount')}
          </Link>
        </div>
      </AlertDescription>
    </Alert>
  );
}
