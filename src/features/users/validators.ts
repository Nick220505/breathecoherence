import { z } from 'zod';

const roleEnum = z.enum(['USER', 'ADMIN']);

export const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.email(),
  password: z.string().min(6),
  role: roleEnum.optional(),
  verifyToken: z.string().nullable().optional(),
  verifyTokenExpiry: z.date().nullable().optional(),
});

export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  id: z.string(),
  name: z.string().min(1).optional(),
  email: z.email().optional(),
  role: roleEnum.optional(),
  emailVerified: z.boolean().optional(),
  verifyToken: z.string().nullable().optional(),
  verifyTokenExpiry: z.date().nullable().optional(),
});

export type UpdateUser = z.infer<typeof updateUserSchema>;

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
