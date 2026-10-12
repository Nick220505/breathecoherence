import { z } from 'zod';

export const CUSTOM_BLEND_CART_ID = 'custom-blend';
export const CUSTOM_BLEND_CART_ID_PREFIX = `${CUSTOM_BLEND_CART_ID}-`;
export const CUSTOM_BLEND_PRICE = 19.99;

export const customBlendBaseEnum = z.enum(['brandy', 'water']);
export type CustomBlendBase = z.infer<typeof customBlendBaseEnum>;

export const createProductSchema = z.object({
  name: z.string().min(3),
  description: z.string().min(10),
  price: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  imageBase64: z
    .union([z.string().startsWith('data:image/'), z.string().max(0), z.null()])
    .nullable(),
  categoryId: z.string().min(1),
});

export type CreateProduct = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.extend({
  id: z.string(),
});

export type UpdateProduct = z.infer<typeof updateProductSchema>;

export const productSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  imageBase64: z.string().nullable(),
  category: z.object({ name: z.string() }).optional(),
});

export type ProductSummary = z.infer<typeof productSummarySchema>;
