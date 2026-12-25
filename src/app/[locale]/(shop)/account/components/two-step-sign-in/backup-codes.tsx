import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

interface BackupCodesProps {
  codes: string[];
  onDone: () => void;
}

export function BackupCodes({ codes, onDone }: Readonly<BackupCodesProps>) {
  const t = useTranslations('BackupCodes');

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyError'));
    }
  };

  return (
    <div className="max-w-md space-y-4">
      <p className="text-sm">{t('description')}</p>
      <ul className="bg-muted grid grid-cols-2 gap-2 rounded-md p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={copyCodes}>
          {t('copy')}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('done')}
        </Button>
      </div>
    </div>
  );
}
