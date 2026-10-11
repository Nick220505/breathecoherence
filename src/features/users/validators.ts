import { z } from 'zod';

import { roleEnum } from './schema';

export const roleSchema = z.enum(roleEnum.enumValues);
export type UserRole = z.infer<typeof roleSchema>;

export const createUserSchema = z.object({
  name: z.string().min(1).describe("User's full name"),
  email: z.email().describe("User's email address"),
  password: z.string().min(6).describe("User's password (min 6 characters)"),
  role: roleSchema
    .optional()
    .describe("User's role (USER, EMPLOYEE, or ADMIN)"),
  verifyToken: z
    .string()
    .nullable()
    .optional()
    .describe('Email verification token'),
  verifyTokenExpiry: z
    .date()
    .nullable()
    .optional()
    .describe('Email verification token expiry date'),
});

export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  id: z.string().describe('User ID'),
  name: z.string().min(1).optional().describe("User's full name"),
  email: z.email().optional().describe("User's email address"),
  role: roleSchema
    .optional()
    .describe("User's role (USER, EMPLOYEE, or ADMIN)"),
  emailVerified: z
    .boolean()
    .optional()
    .describe('Whether the email has been verified'),
  verifyToken: z
    .string()
    .nullable()
    .optional()
    .describe('Email verification token'),
  verifyTokenExpiry: z
    .date()
    .nullable()
    .optional()
    .describe('Email verification token expiry date'),
});

export type UpdateUser = z.infer<typeof updateUserSchema>;

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).describe("User's full name"),
  email: z.email().describe("User's email address"),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
