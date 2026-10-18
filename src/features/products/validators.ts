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

export const createProductSchema = z.object({
  name: z.string().min(3),
  description: z.string().min(10),
  price: z.coerce.number<string | number>().min(0),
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
});

export type CreateProduct = z.infer<typeof createProductSchema>;
export type CreateProductInput = z.input<typeof createProductSchema>;

export const updateProductSchema = createProductSchema;

export type UpdateProduct = z.infer<typeof updateProductSchema>;
export type UpdateProductInput = z.input<typeof updateProductSchema>;

export const productSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  imageBase64: z.string().nullable(),
  category: z.object({ name: z.string() }).optional(),
});

export type ProductSummary = z.infer<typeof productSummarySchema>;
