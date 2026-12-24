import { z } from 'zod';

import { fromCents } from '@/lib/money';

import {
  MAX_ENCODED_IMAGE_LENGTH,
  MAX_PRICE_CENTS,
  MAX_STOCK_UNITS,
  MIN_PRICE_CENTS,
} from './constants';

export const customBlendBaseEnum = z.enum(['brandy', 'water']);

export type CustomBlendBase = z.infer<typeof customBlendBaseEnum>;

export const customBlendFormSchema = z
  .object({
    base: z.union([customBlendBaseEnum, z.literal('')]),
    essenceIds: z.array(z.string()).length(7),
  })
  .refine((values) => values.base !== '')
  .refine((values) =>
    values.essenceIds.slice(0, 2).every((essenceId) => essenceId !== ''),
  )
  .refine((values) => {
    const selectedEssenceIds = values.essenceIds.filter(
      (essenceId) => essenceId !== '',
    );
    return new Set(selectedEssenceIds).size === selectedEssenceIds.length;
  });

export type CustomBlendFormValues = z.infer<typeof customBlendFormSchema>;

const productFields = {
  name: z.string().trim().min(3).max(255),
  description: z.string().trim().min(10),
  categoryId: z.string().min(1),
};

const newImageSchema = z
  .string()
  .regex(/^data:image\/(png|jpeg|webp);base64,/)
  .max(MAX_ENCODED_IMAGE_LENGTH);

const stockUnitsSchema = z.number().int().min(0).max(MAX_STOCK_UNITS);
const priceCentsSchema = z
  .number()
  .int()
  .min(MIN_PRICE_CENTS)
  .max(MAX_PRICE_CENTS);

const toNumberInput = (value: string | number) =>
  value === '' ? undefined : Number(value);

export const productFormSchema = z.object({
  ...productFields,
  image: z
    .string()
    .regex(/^$|^https:\/\/|^data:image\/(png|jpeg|webp);base64,/)
    .max(MAX_ENCODED_IMAGE_LENGTH),
  price: z.preprocess(
    toNumberInput,
    z.number().min(fromCents(MIN_PRICE_CENTS)).max(fromCents(MAX_PRICE_CENTS)),
  ),
  stock: z.preprocess(toNumberInput, stockUnitsSchema),
  minStock: z.preprocess(toNumberInput, stockUnitsSchema),
});

export type ProductForm = z.infer<typeof productFormSchema>;
export type ProductFormInput = z.input<typeof productFormSchema>;

export const createProductSchema = z.object({
  ...productFields,
  image: newImageSchema.nullable(),
  priceCents: priceCentsSchema,
  stock: stockUnitsSchema,
  minStock: stockUnitsSchema,
});

export type CreateProduct = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema
  .omit({ stock: true })
  .extend({
    image: newImageSchema.nullable().optional(),
    stockChange: z
      .object({ from: z.number().int().min(0), to: stockUnitsSchema })
      .optional(),
  });

export type UpdateProduct = z.infer<typeof updateProductSchema>;

export const updateProductStatusSchema = z.object({ isActive: z.boolean() });

export type UpdateProductStatus = z.infer<typeof updateProductStatusSchema>;

const cartChangeSchema = z.object({
  lineId: z.string(),
  kind: z.enum(['REMOVED', 'REDUCED', 'PRICE_CHANGED', 'BASE_REQUIRED']),
  name: z.string(),
  essenceNames: z.array(z.string()).nullable(),
  base: customBlendBaseEnum.nullable(),
  quantity: z.number().int().min(0),
  priceCents: z.number().int().min(0),
});

export type CartChange = z.infer<typeof cartChangeSchema>;

export const storedCartSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      priceCents: z.number().int().min(0),
      stock: z.number().int().min(0),
      imageUrl: z.string().nullable().default(null),
      categoryId: z.string(),
      createdAt: z.coerce.date(),
      updatedAt: z.coerce.date(),
      quantity: z.number().int().min(1),
      base: customBlendBaseEnum.optional(),
      customBlend: z
        .object({
          base: customBlendBaseEnum,
          essenceIds: z.array(z.string()),
          essences: z
            .array(
              z.object({
                id: z.string(),
                name: z.string(),
                stock: z.number().int().min(0),
              }),
            )
            .default([]),
        })
        .optional(),
    }),
  ),
  changes: z.array(cartChangeSchema).default([]),
  completedCheckoutId: z.string().nullable(),
});

export type StoredCart = z.infer<typeof storedCartSchema>;
