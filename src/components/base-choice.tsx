'use client';

import { useId } from 'react';
import { Droplet, Wine } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  type CustomBlendBase,
  customBlendBaseEnum,
} from '@/features/products/validators';

const BASE_ICONS = { brandy: Wine, water: Droplet };

interface BaseChoiceProps {
  value: CustomBlendBase | null;
  onChange: (base: CustomBlendBase) => void;
}

export function BaseChoice({ value, onChange }: Readonly<BaseChoiceProps>) {
  const t = useTranslations('BaseChoice');
  const id = useId();

  return (
    <FieldSet className="gap-0">
      <FieldLegend id={`${id}-legend`}>{t('label')}</FieldLegend>
      <RadioGroup
        aria-labelledby={`${id}-legend`}
        value={value}
        onValueChange={(base) => {
          const { data } = customBlendBaseEnum.safeParse(base);
          if (data) onChange(data);
        }}
        className="xs:grid-cols-2"
      >
        {customBlendBaseEnum.options.map((base) => {
          const Icon = BASE_ICONS[base];

          return (
            <FieldLabel key={base} htmlFor={`${id}-${base}`}>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>
                    <Icon className="text-brand size-4" />
                    {t(`${base}.name`)}
                  </FieldTitle>
                  <FieldDescription>
                    {t(`${base}.description`)}
                  </FieldDescription>
                </FieldContent>
                <RadioGroupItem id={`${id}-${base}`} value={base} />
              </Field>
            </FieldLabel>
          );
        })}
      </RadioGroup>
    </FieldSet>
  );
}
