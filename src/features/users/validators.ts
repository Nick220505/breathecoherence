import { z } from 'zod';

import { MIN_PASSWORD_LENGTH } from '@/features/auth/constants';
import { userRoles } from '@/features/auth/permissions';
import { routing } from '@/i18n/routing';

const roleSchema = z.enum(userRoles);

export const createUserSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  password: z.string().min(MIN_PASSWORD_LENGTH),
  role: roleSchema,
});

export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  role: roleSchema,
});

export type UpdateUser = z.infer<typeof updateUserSchema>;

export const adminUserUpdateSchema = z.object({
  userId: z.string().min(1),
  data: updateUserSchema.pick({ name: true, role: true }).partial(),
});

export type AdminUserUpdate = z.infer<typeof adminUserUpdateSchema>;

export const setUserRoleSchema = z.object({
  userId: z.string().min(1),
  role: roleSchema,
});

export type SetUserRole = z.infer<typeof setUserRoleSchema>;

export const removeUserSchema = z.object({
  userId: z.string().min(1),
});
export type RemoveUser = z.infer<typeof removeUserSchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1),
});

export type UpdateProfile = z.infer<typeof updateProfileSchema>;

export const updateLocaleSchema = z.object({
  locale: z.enum(routing.locales),
});

export type UpdateLocale = z.infer<typeof updateLocaleSchema>;
