import { Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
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
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <UserIcon className="h-4 w-4" />
              {t('name')}
            </FormLabel>
            <FormControl>
              <Input placeholder={t('placeholder.name')} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              {t('email')}
            </FormLabel>
            <FormControl>
              <Input
                type="email"
                placeholder={t('placeholder.email')}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {hasPassword && (
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                {t('password')}
              </FormLabel>
              <FormControl>
                <Input
                  type="password"
                  placeholder={t('placeholder.password')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      <FormField
        control={form.control}
        name="role"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              {t('role')}
            </FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder={t('placeholder.role')} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="USER">{t('roles.user')}</SelectItem>
                <SelectItem value="EMPLOYEE">{t('roles.employee')}</SelectItem>
                <SelectItem value="THERAPIST">
                  {t('roles.therapist')}
                </SelectItem>
                <SelectItem value="ADMIN">{t('roles.admin')}</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
