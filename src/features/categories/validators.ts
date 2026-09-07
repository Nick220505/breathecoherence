import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(3),
  description: z.string().min(10),
});

export type CreateCategory = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.extend({
  id: z.string(),
});

export type UpdateCategory = z.infer<typeof updateCategorySchema>;
