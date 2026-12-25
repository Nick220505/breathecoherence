import { Mail, Shield, User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';

import { PasswordField } from '@/components/password-field';
import { TextField } from '@/components/text-field';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CreateUser } from '@/features/users/validators';

interface UserFormFieldsProps {
  hasPassword?: boolean;
}

export function UserFormFields({
  hasPassword = false,
}: Readonly<UserFormFieldsProps>) {
  const t = useTranslations('UserFormFields');
  const form = useFormContext<CreateUser>();

  return (
    <>
      <TextField
        control={form.control}
        name="name"
        label={t('name')}
        icon={UserIcon}
        placeholder={t('placeholder.name')}
      />

      <TextField
        control={form.control}
        name="email"
        label={t('email')}
        icon={Mail}
        type="email"
        placeholder={t('placeholder.email')}
      />

      {hasPassword && (
        <PasswordField
          control={form.control}
          name="password"
          label={t('password')}
          autoComplete="new-password"
          placeholder={t('placeholder.password')}
        />
      )}

      <Controller
        control={form.control}
        name="role"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="user-role">
              <Shield className="size-4" />
              {t('role')}
            </FieldLabel>
            <Select
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
            >
              <SelectTrigger
                id="user-role"
                ref={field.ref}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? 'user-role-error' : undefined
                }
              >
                <SelectValue placeholder={t('placeholder.role')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USER">{t('roles.user')}</SelectItem>
                <SelectItem value="EMPLOYEE">{t('roles.employee')}</SelectItem>
                <SelectItem value="THERAPIST">
                  {t('roles.therapist')}
                </SelectItem>
                <SelectItem value="ADMIN">{t('roles.admin')}</SelectItem>
              </SelectContent>
            </Select>
            <FieldError id="user-role-error" errors={[fieldState.error]} />
          </Field>
        )}
      />
    </>
  );
}
