import { startTransition, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
import { Button } from '@/components/ui/button';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { SavedPasskey } from '@/features/auth/types';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface RemovePasskeyProps {
  passkey: SavedPasskey;
}

export function RemovePasskey({ passkey }: Readonly<RemovePasskeyProps>) {
  const t = useTranslations('RemovePasskey');
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const removePasskey = async () => {
    try {
      const { error } = await sendConfirmed(() =>
        authClient.passkey.deletePasskey({ id: passkey.id }),
      );
      if (error) {
        toast.error(t('error'));
        return;
      }

      toast.success(t('success'));
      startTransition(() => {
        router.refresh();
        setIsOpen(false);
      });
    } catch {
      toast.error(t('error'));
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('label', { name: passkey.name ?? t('unnamed') })}
        onClick={() => setIsOpen(true)}
      >
        <Trash2 />
      </Button>
      <ConfirmDeleteDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={t('title')}
        description={t('description')}
        onConfirm={removePasskey}
      >
        <PasswordConfirmationDialog {...passwordDialog} />
      </ConfirmDeleteDialog>
    </>
  );
}
