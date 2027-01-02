import { z } from 'zod';

import { userRoles } from '@/features/auth/permissions';
import { nameSchema } from '@/features/auth/validators';
import { routing } from '@/i18n/routing';

const MAX_SUSPENSION_REASON_LENGTH = 200;

const roleSchema = z.enum(userRoles);
export const localeSchema = z.enum(routing.locales);

export const createUserSchema = z.object({
  name: nameSchema,
  email: z.email(),
  role: roleSchema,
});

export type CreateUser = z.infer<typeof createUserSchema>;

export const newUserFieldsSchema = z
  .strictObject({ emailVerified: z.literal(true) })
  .optional();

export const updateUserSchema = z.object({
  name: nameSchema,
  email: z.email(),
  role: roleSchema,
});

export type UpdateUser = z.infer<typeof updateUserSchema>;

export const adminUserUpdateSchema = z.object({
  userId: z.string().min(1),
  data: z.strictObject(updateUserSchema.shape).partial(),
});

export type AdminUserUpdate = z.infer<typeof adminUserUpdateSchema>;

export const updatedUserSchema = updateUserSchema.extend({
  id: z.string(),
  name: z.string(),
  locale: localeSchema.nullish(),
});

export type UpdatedUser = z.infer<typeof updatedUserSchema>;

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
  name: nameSchema,
});

export type UpdateProfile = z.infer<typeof updateProfileSchema>;
