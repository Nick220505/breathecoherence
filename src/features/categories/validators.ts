import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().trim().min(3).max(255),
  description: z.string().trim().min(10),
});

export type CategoryInput = z.infer<typeof categorySchema>;
