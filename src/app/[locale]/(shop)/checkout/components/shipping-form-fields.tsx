'use client';

import { useId } from 'react';
import { FileText, Home, Mail, Map, MapPin, MapPinIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, type UseFormReturn, useFormState } from 'react-hook-form';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Checkout } from '@/features/orders/validators';

import { ShippingFieldError } from './shipping-field-error';

interface ShippingFormFieldsProps {
  form: UseFormReturn<Checkout>;
}

export function ShippingFormFields({
  form,
}: Readonly<ShippingFormFieldsProps>) {
  const t = useTranslations('ShippingFormFields');
  const formId = useId();
  const { control, register } = form;
  const { errors } = useFormState({ control });

  return (
    <div className="space-y-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <MapPin className="h-5 w-5" />
        {t('shippingInfo')}
      </h2>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label
            htmlFor={`${formId}-name`}
            className="flex items-center gap-2 text-sm font-medium"
          >
            <FileText className="h-4 w-4" />
            {t('name')}
          </Label>
          <Input
            id={`${formId}-name`}
            {...register('name')}
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name && `${formId}-name-error`}
            placeholder={t('placeholder.name')}
          />
          <ShippingFieldError
            id={`${formId}-name-error`}
            message={errors.name?.message}
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor={`${formId}-email`}
            className="flex items-center gap-2 text-sm font-medium"
          >
            <Mail className="h-4 w-4" />
            {t('email')}
          </Label>
          <Input
            id={`${formId}-email`}
            type="email"
            {...register('email')}
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email && `${formId}-email-error`}
            placeholder={t('placeholder.email')}
          />
          <ShippingFieldError
            id={`${formId}-email-error`}
            message={errors.email?.message}
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor={`${formId}-address`}
            className="flex items-center gap-2 text-sm font-medium"
          >
            <Home className="h-4 w-4" />
            {t('address')}
          </Label>
          <Input
            id={`${formId}-address`}
            {...register('address')}
            autoComplete="shipping street-address"
            aria-invalid={!!errors.address}
            aria-describedby={errors.address && `${formId}-address-error`}
            placeholder={t('placeholder.address')}
          />
          <ShippingFieldError
            id={`${formId}-address-error`}
            message={errors.address?.message}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label
              htmlFor={`${formId}-city`}
              className="flex items-center gap-2 text-sm font-medium"
            >
              <MapPinIcon className="h-4 w-4" />
              {t('city')}
            </Label>
            <Input
              id={`${formId}-city`}
              {...register('city')}
              autoComplete="shipping address-level2"
              aria-invalid={!!errors.city}
              aria-describedby={errors.city && `${formId}-city-error`}
              placeholder={t('placeholder.city')}
            />
            <ShippingFieldError
              id={`${formId}-city-error`}
              message={errors.city?.message}
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor={`${formId}-state`}
              className="flex items-center gap-2 text-sm font-medium"
            >
              <Map className="h-4 w-4" />
              {t('state')}
            </Label>
            <Controller
              control={control}
              name="state"
              render={({ field }) => (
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
                    aria-invalid={!!errors.state}
                    aria-describedby={errors.state && `${formId}-state-error`}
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
              )}
            />
            <ShippingFieldError
              id={`${formId}-state-error`}
              message={errors.state?.message}
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor={`${formId}-postalCode`}
              className="flex items-center gap-2 text-sm font-medium"
            >
              <MapPinIcon className="h-4 w-4" />
              {t('zipCode')}
            </Label>
            <Input
              id={`${formId}-postalCode`}
              {...register('postalCode')}
              autoComplete="shipping postal-code"
              aria-invalid={!!errors.postalCode}
              aria-describedby={
                errors.postalCode && `${formId}-postalCode-error`
              }
              placeholder={t('placeholder.zipCode')}
            />
            <ShippingFieldError
              id={`${formId}-postalCode-error`}
              message={errors.postalCode?.message}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label
          htmlFor={`${formId}-orderNotes`}
          className="flex items-center gap-2 text-sm font-medium"
        >
          <FileText className="h-4 w-4" />
          {t('orderNotes')}
        </Label>
        <Textarea
          id={`${formId}-orderNotes`}
          {...register('orderNotes')}
          className="min-h-[100px]"
          aria-invalid={!!errors.orderNotes}
          aria-describedby={errors.orderNotes && `${formId}-orderNotes-error`}
          maxLength={1000}
          placeholder={t('placeholder.orderNotes')}
        />
        <ShippingFieldError
          id={`${formId}-orderNotes-error`}
          message={errors.orderNotes?.message}
        />
      </div>
    </div>
  );
}
