'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { AuthenticatorSetup } from './authenticator-setup';
import { BackupCodes } from './backup-codes';
import { CurrentPasswordForm } from './current-password-form';

type Step =
  | { name: 'status' }
  | { name: 'password'; change: 'enable' | 'newCodes' | 'disable' }
  | { name: 'authenticator'; authenticatorUri: string; backupCodes: string[] }
  | { name: 'backupCodes'; backupCodes: string[] };

interface TwoStepSignInProps {
  isEnabled: boolean;
  isRequired: boolean;
}

export function TwoStepSignIn({
  isEnabled,
  isRequired,
}: Readonly<TwoStepSignInProps>) {
  const t = useTranslations('TwoStepSignIn');
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: 'status' });

  const showStatus = () => setStep({ name: 'status' });

  const startSetup = async (password: string) => {
    const { data, error } = await authClient.twoFactor.enable({ password });
    if (error) return error.code ?? 'UNKNOWN';
    if (data.method !== 'totp') return 'UNKNOWN';
    setStep({
      name: 'authenticator',
      authenticatorUri: data.totpURI,
      backupCodes: data.backupCodes,
    });
  };

  const createNewCodes = async (password: string) => {
    const { data, error } = await authClient.twoFactor.generateBackupCodes({
      password,
    });
    if (error) return error.code ?? 'UNKNOWN';
    setStep({ name: 'backupCodes', backupCodes: data.backupCodes });
  };

  const turnOff = async (password: string) => {
    const { error } = await authClient.twoFactor.disable({ password });
    if (error) return error.code ?? 'UNKNOWN';
    toast.success(t('disabledSuccess'));
    showStatus();
    router.refresh();
  };

  const confirmChange = {
    enable: startSetup,
    newCodes: createNewCodes,
    disable: turnOff,
  };

  if (step.name === 'password')
    return (
      <CurrentPasswordForm
        hint={t(`${step.change}Hint`)}
        onConfirm={confirmChange[step.change]}
        onCancel={showStatus}
      />
    );

  if (step.name === 'authenticator')
    return (
      <AuthenticatorSetup
        authenticatorUri={step.authenticatorUri}
        onVerified={() => {
          toast.success(t('enabledSuccess'));
          setStep({ name: 'backupCodes', backupCodes: step.backupCodes });
          router.refresh();
        }}
        onCancel={showStatus}
      />
    );

  if (step.name === 'backupCodes')
    return <BackupCodes codes={step.backupCodes} onDone={showStatus} />;

  return (
    <div className="space-y-4">
      {isRequired && (
        <p className="rounded-md bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
          {t('required')}
        </p>
      )}
      <p className="text-sm">{isEnabled ? t('enabled') : t('disabled')}</p>
      <div className="flex flex-wrap gap-2">
        {isEnabled ? (
          <>
            <Button
              variant="outline"
              onClick={() => setStep({ name: 'password', change: 'newCodes' })}
            >
              {t('newCodes')}
            </Button>
            <Button
              variant="outline"
              onClick={() => setStep({ name: 'password', change: 'disable' })}
            >
              {t('disable')}
            </Button>
          </>
        ) : (
          <Button
            onClick={() => setStep({ name: 'password', change: 'enable' })}
          >
            {t('enable')}
          </Button>
        )}
      </div>
    </div>
  );
}
