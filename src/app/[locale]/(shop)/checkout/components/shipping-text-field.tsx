import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { type Control, Controller, type FieldPath } from 'react-hook-form';

import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Checkout } from '@/features/orders/validators';

interface ShippingTextFieldProps {
  control: Control<Checkout>;
  name: FieldPath<Checkout>;
  label: string;
  icon: LucideIcon;
  placeholder: string;
  autoComplete: string;
  type?: 'text' | 'email';
}

export function ShippingTextField({
  control,
  name,
  label,
  icon: Icon,
  placeholder,
  autoComplete,
  type = 'text',
}: Readonly<ShippingTextFieldProps>) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>
            <Icon className="size-4" />
            {label}
          </FieldLabel>
          <Input
            {...field}
            id={id}
            type={type}
            autoComplete={autoComplete}
            placeholder={placeholder}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? errorId : undefined}
          />
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
