import { z } from 'zod';

export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: z.enum(['USER', 'ADMIN']),
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type Login = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().min(1),
    email: z.email(),
    password: z.string().min(6),
    confirmPassword: z.string().min(6),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
  });

export type Register = z.infer<typeof registerSchema>;

export const verifySchema = z.object({
  email: z.email(),
  code: z.string().length(6),
});

export type Verify = z.infer<typeof verifySchema>;
