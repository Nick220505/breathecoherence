'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Controller, type UseFormReturn } from 'react-hook-form';

import { TextField } from '@/components/text-field';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { US_STATES } from '@/features/checkout/constants';
import type { Checkout } from '@/features/orders/validators';

interface ShippingFormFieldsProps {
  form: UseFormReturn<Checkout>;
}

export function ShippingFormFields({
  form,
}: Readonly<ShippingFormFieldsProps>) {
  const t = useTranslations('ShippingFormFields');
  const formId = useId();
  const { control } = form;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-medium">{t('shippingInfo')}</h2>
        <p className="text-muted-foreground text-sm">{t('requiredHint')}</p>
      </div>

      <FieldGroup className="gap-5">
        <FieldGroup className="gap-5">
          <TextField
            control={control}
            name="name"
            label={t('name')}
            autoComplete="shipping name"
          />
          <TextField
            control={control}
            name="email"
            type="email"
            label={t('email')}
            autoComplete="shipping email"
          />
          <TextField
            control={control}
            name="address"
            label={t('address')}
            autoComplete="shipping street-address"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1.2fr_1fr]">
            <TextField
              control={control}
              name="city"
              label={t('city')}
              autoComplete="shipping address-level2"
            />
            <Controller
              control={control}
              name="state"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-state`}>
                    {t('state')}
                  </FieldLabel>
                  <Select
                    items={US_STATES}
                    name={field.name}
                    value={field.value || null}
                    onValueChange={field.onChange}
                    autoComplete="shipping address-level1"
                  >
                    <SelectTrigger
                      id={`${formId}-state`}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? `${formId}-state-error` : undefined
                      }
                    >
                      <SelectValue placeholder={t('placeholder.state')} />
                    </SelectTrigger>
                    <SelectContent>
                      {US_STATES.map(({ value, label }) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError
                    id={`${formId}-state-error`}
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />
            <TextField
              control={control}
              name="postalCode"
              label={t('zipCode')}
              autoComplete="shipping postal-code"
            />
          </div>
        </FieldGroup>

        <Controller
          control={control}
          name="orderNotes"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${formId}-orderNotes`}>
                {t('orderNotes')}
              </FieldLabel>
              <Textarea
                {...field}
                id={`${formId}-orderNotes`}
                className="min-h-[100px]"
                maxLength={1000}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? `${formId}-orderNotes-error` : undefined
                }
              />
              <FieldError
                id={`${formId}-orderNotes-error`}
                errors={[fieldState.error]}
              />
            </Field>
          )}
        />
      </FieldGroup>
    </div>
  );
}
