import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(3).max(255),
  description: z.string().trim().min(10),
});

export type CreateCategory = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema;

export type UpdateCategory = z.infer<typeof updateCategorySchema>;
