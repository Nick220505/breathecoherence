'use client';

import { useId } from 'react';
import { FileText, Home, Mail, Map, MapPin, MapPinIcon } from 'lucide-react';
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
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <MapPin className="h-5 w-5" />
        {t('shippingInfo')}
      </h2>

      <FieldGroup className="gap-6">
        <FieldGroup>
          <TextField
            control={control}
            name="name"
            label={t('name')}
            icon={FileText}
            autoComplete="shipping name"
            placeholder={t('placeholder.name')}
          />
          <TextField
            control={control}
            name="email"
            type="email"
            label={t('email')}
            icon={Mail}
            autoComplete="shipping email"
            placeholder={t('placeholder.email')}
          />
          <TextField
            control={control}
            name="address"
            label={t('address')}
            icon={Home}
            autoComplete="shipping street-address"
            placeholder={t('placeholder.address')}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <TextField
              control={control}
              name="city"
              label={t('city')}
              icon={MapPinIcon}
              autoComplete="shipping address-level2"
              placeholder={t('placeholder.city')}
            />
            <Controller
              control={control}
              name="state"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-state`}>
                    <Map className="size-4" />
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
              icon={MapPinIcon}
              autoComplete="shipping postal-code"
              placeholder={t('placeholder.zipCode')}
            />
          </div>
        </FieldGroup>

        <Controller
          control={control}
          name="orderNotes"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${formId}-orderNotes`}>
                <FileText className="size-4" />
                {t('orderNotes')}
              </FieldLabel>
              <Textarea
                {...field}
                id={`${formId}-orderNotes`}
                className="min-h-[100px]"
                maxLength={1000}
                placeholder={t('placeholder.orderNotes')}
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
