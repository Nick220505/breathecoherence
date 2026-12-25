import { Lock, type LucideIcon } from 'lucide-react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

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
  control,
  name,
  label,
  autoComplete,
  icon: Icon = Lock,
  placeholder,
  disabled,
}: Readonly<PasswordFieldProps<Values>>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="flex items-center gap-2">
            <Icon className="h-4 w-4" />
            {label}
          </FormLabel>
          <FormControl>
            <Input
              type="password"
              autoComplete={autoComplete}
              placeholder={placeholder}
              {...field}
              disabled={disabled}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
