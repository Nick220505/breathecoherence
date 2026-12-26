import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  type Control,
  Controller,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface TextFieldProps<
  Values extends FieldValues,
  SubmittedValues,
> extends Pick<
  React.ComponentProps<typeof Input>,
  'type' | 'autoComplete' | 'placeholder' | 'disabled' | 'min' | 'step'
> {
  control: Control<Values, unknown, SubmittedValues>;
  name: FieldPath<Values>;
  deps?: FieldPath<Values>[];
  label: string;
  icon?: LucideIcon;
  description?: string;
}

export function TextField<
  Values extends FieldValues,
  SubmittedValues = Values,
>({
  control,
  name,
  deps,
  label,
  icon: Icon,
  description,
  ...inputProps
}: Readonly<TextFieldProps<Values, SubmittedValues>>) {
  const id = useId();
  const descriptionId = description && `${id}-description`;
  const errorId = `${id}-error`;

  return (
    <Controller
      control={control}
      name={name}
      rules={{ deps }}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>
            {Icon && <Icon className="size-4" />}
            {label}
          </FieldLabel>
          <Input
            {...field}
            {...inputProps}
            id={id}
            aria-invalid={fieldState.invalid}
            aria-describedby={
              [descriptionId, fieldState.invalid && errorId]
                .filter(Boolean)
                .join(' ') || undefined
            }
          />
          {description && (
            <FieldDescription id={descriptionId}>
              {description}
            </FieldDescription>
          )}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
