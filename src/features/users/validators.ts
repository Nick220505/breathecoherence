import { z } from 'zod';

import { MIN_PASSWORD_LENGTH } from '@/features/auth/constants';
import { userRoles } from '@/features/auth/permissions';
import { routing } from '@/i18n/routing';

const MAX_SUSPENSION_REASON_LENGTH = 200;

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

export const suspendUserSchema = z.object({
  userId: z.string().min(1),
  banReason: z.string().trim().max(MAX_SUSPENSION_REASON_LENGTH).optional(),
});

export type SuspendUser = z.infer<typeof suspendUserSchema>;

export const suspensionReasonSchema = suspendUserSchema
  .pick({ banReason: true })
  .required();

export type SuspensionReason = z.infer<typeof suspensionReasonSchema>;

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
