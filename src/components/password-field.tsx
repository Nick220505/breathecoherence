import { Lock, type LucideIcon } from 'lucide-react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { TextField } from '@/components/text-field';

interface PasswordFieldProps<Values extends FieldValues> {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  icon?: LucideIcon;
  placeholder?: string;
  disabled?: boolean;
}

export function PasswordField<Values extends FieldValues>({
  icon = Lock,
  ...props
}: Readonly<PasswordFieldProps<Values>>) {
  return <TextField {...props} type="password" icon={icon} />;
}
