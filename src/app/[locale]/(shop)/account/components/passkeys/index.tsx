'use client';

import { useState, useTransition } from 'react';
import { KeyRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { FormError } from '@/components/form-error';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { SavedPasskey } from '@/features/auth/types';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { formatDate } from '@/lib/format-date';

import { RemovePasskey } from './remove-passkey';

interface PasskeysProps {
  passkeys: SavedPasskey[];
}

export function Passkeys({ passkeys }: Readonly<PasskeysProps>) {
  const t = useTranslations('Passkeys');
  const locale = useLocale();
  const router = useRouter();
  const [isAdding, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const addPasskey = () => {
    setError(undefined);
    startTransition(async () => {
      const { error: failure } = await sendConfirmed(() =>
        authClient.passkey.addPasskey(),
      ).catch(() => ({ error: { code: undefined } }));
      if (failure) {
        const code = 'code' in failure ? failure.code : undefined;
        setError(
          code && t.has(`errors.${code}`) ? t(`errors.${code}`) : t('error'),
        );
        return;
      }

      toast.success(t('added'));
      startTransition(() => {
        router.refresh();
      });
    });
  };

  return (
    <div className="space-y-4">
      {passkeys.length === 0 ? (
        <p className="text-sm">{t('empty')}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {passkeys.map((passkey) => (
            <li key={passkey.id} className="flex items-center gap-3 p-3">
              <KeyRound className="text-muted-foreground size-5 shrink-0" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">{passkey.name ?? t('unnamed')}</p>
                {passkey.createdAt && (
                  <p className="text-muted-foreground">
                    {t('createdAt', {
                      date: formatDate(passkey.createdAt, locale, {
                        withTime: false,
                      }),
                    })}
                  </p>
                )}
              </div>
              <RemovePasskey passkey={passkey} />
            </li>
          ))}
        </ul>
      )}
      <FormError message={error} />
      <Button variant="outline" disabled={isAdding} onClick={addPasskey}>
        {isAdding && <Spinner />}
        {t('add')}
      </Button>
      <PasswordConfirmationDialog {...passwordDialog} />
    </div>
  );
}
