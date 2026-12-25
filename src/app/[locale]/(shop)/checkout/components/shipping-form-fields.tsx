'use client';

import { useId } from 'react';
import { FileText, Home, Mail, Map, MapPin, MapPinIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, type UseFormReturn } from 'react-hook-form';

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
import type { Checkout } from '@/features/orders/validators';

import { ShippingTextField } from './shipping-text-field';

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
          <ShippingTextField
            control={control}
            name="name"
            label={t('name')}
            icon={FileText}
            autoComplete="name"
            placeholder={t('placeholder.name')}
          />
          <ShippingTextField
            control={control}
            name="email"
            type="email"
            label={t('email')}
            icon={Mail}
            autoComplete="email"
            placeholder={t('placeholder.email')}
          />
          <ShippingTextField
            control={control}
            name="address"
            label={t('address')}
            icon={Home}
            autoComplete="shipping street-address"
            placeholder={t('placeholder.address')}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ShippingTextField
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
                    name={field.name}
                    value={field.value}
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
                      <SelectItem value="AL">Alabama</SelectItem>
                      <SelectItem value="AK">Alaska</SelectItem>
                      <SelectItem value="AZ">Arizona</SelectItem>
                      <SelectItem value="AR">Arkansas</SelectItem>
                      <SelectItem value="CA">California</SelectItem>
                      <SelectItem value="CO">Colorado</SelectItem>
                      <SelectItem value="CT">Connecticut</SelectItem>
                      <SelectItem value="DE">Delaware</SelectItem>
                      <SelectItem value="FL">Florida</SelectItem>
                      <SelectItem value="GA">Georgia</SelectItem>
                      <SelectItem value="HI">Hawaii</SelectItem>
                      <SelectItem value="ID">Idaho</SelectItem>
                      <SelectItem value="IL">Illinois</SelectItem>
                      <SelectItem value="IN">Indiana</SelectItem>
                      <SelectItem value="IA">Iowa</SelectItem>
                      <SelectItem value="KS">Kansas</SelectItem>
                      <SelectItem value="KY">Kentucky</SelectItem>
                      <SelectItem value="LA">Louisiana</SelectItem>
                      <SelectItem value="ME">Maine</SelectItem>
                      <SelectItem value="MD">Maryland</SelectItem>
                      <SelectItem value="MA">Massachusetts</SelectItem>
                      <SelectItem value="MI">Michigan</SelectItem>
                      <SelectItem value="MN">Minnesota</SelectItem>
                      <SelectItem value="MS">Mississippi</SelectItem>
                      <SelectItem value="MO">Missouri</SelectItem>
                      <SelectItem value="MT">Montana</SelectItem>
                      <SelectItem value="NE">Nebraska</SelectItem>
                      <SelectItem value="NV">Nevada</SelectItem>
                      <SelectItem value="NH">New Hampshire</SelectItem>
                      <SelectItem value="NJ">New Jersey</SelectItem>
                      <SelectItem value="NM">New Mexico</SelectItem>
                      <SelectItem value="NY">New York</SelectItem>
                      <SelectItem value="NC">North Carolina</SelectItem>
                      <SelectItem value="ND">North Dakota</SelectItem>
                      <SelectItem value="OH">Ohio</SelectItem>
                      <SelectItem value="OK">Oklahoma</SelectItem>
                      <SelectItem value="OR">Oregon</SelectItem>
                      <SelectItem value="PA">Pennsylvania</SelectItem>
                      <SelectItem value="RI">Rhode Island</SelectItem>
                      <SelectItem value="SC">South Carolina</SelectItem>
                      <SelectItem value="SD">South Dakota</SelectItem>
                      <SelectItem value="TN">Tennessee</SelectItem>
                      <SelectItem value="TX">Texas</SelectItem>
                      <SelectItem value="UT">Utah</SelectItem>
                      <SelectItem value="VT">Vermont</SelectItem>
                      <SelectItem value="VA">Virginia</SelectItem>
                      <SelectItem value="WA">Washington</SelectItem>
                      <SelectItem value="WV">West Virginia</SelectItem>
                      <SelectItem value="WI">Wisconsin</SelectItem>
                      <SelectItem value="WY">Wyoming</SelectItem>
                    </SelectContent>
                  </Select>
                  <FieldError
                    id={`${formId}-state-error`}
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />
            <ShippingTextField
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
