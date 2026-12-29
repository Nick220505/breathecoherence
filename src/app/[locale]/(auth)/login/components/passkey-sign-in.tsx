import { useState, useTransition } from 'react';
import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

export function PasskeySignIn() {
  const t = useTranslations('PasskeySignIn');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const signIn = () => {
    setError(undefined);
    startTransition(async () => {
      try {
        const { error: failure } = await authClient.signIn.passkey();
        if (failure) {
          const code = 'code' in failure ? failure.code : undefined;
          setError(
            code && t.has(`errors.${code}`) ? t(`errors.${code}`) : t('error'),
          );
          return;
        }

        router.push('/');
        router.refresh();
      } catch {
        setError(t('error'));
      }
    });
  };

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={isPending}
        onClick={signIn}
      >
        {isPending ? <Spinner /> : <KeyRound />}
        {t('submit')}
      </Button>
      <FormError message={error} />
    </div>
  );
}
