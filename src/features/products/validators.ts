import { z } from 'zod';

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
  name: z.string().min(3),
  description: z.string().min(10),
  stock: z.coerce.number<string | number>().int().min(0),
  imageBase64: z
    .union([
      z
        .string()
        .regex(/^data:image\/(png|jpeg|webp);base64,/)
        .max(1_400_000),
      z.string().max(0),
      z.null(),
    ])
    .nullable(),
  categoryId: z.string().min(1),
};

export const productFormSchema = z.object({
  ...productFields,
  price: z.coerce.number<string | number>().min(0),
});

export type ProductForm = z.infer<typeof productFormSchema>;
export type ProductFormInput = z.input<typeof productFormSchema>;

export const createProductSchema = z.object({
  ...productFields,
  priceCents: z.number().int().min(0),
});

export type CreateProduct = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema;

export type UpdateProduct = z.infer<typeof updateProductSchema>;

export const productSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  priceCents: z.number().int(),
  imageBase64: z.string().nullable(),
  category: z.object({ name: z.string() }).optional(),
});

export type ProductSummary = z.infer<typeof productSummarySchema>;

export const storedCartSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      priceCents: z.number().int().min(0),
      stock: z.number().int().min(0),
      imageBase64: z.string().nullable(),
      categoryId: z.string(),
      createdAt: z.coerce.date(),
      updatedAt: z.coerce.date(),
      quantity: z.number().int().min(1),
      customBlend: z
        .object({
          base: customBlendBaseEnum,
          essenceIds: z.array(z.string()),
        })
        .optional(),
    }),
  ),
  completedCheckoutId: z.string().nullable(),
});

export type StoredCart = z.infer<typeof storedCartSchema>;
