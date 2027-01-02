import { z } from 'zod';

import {
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  VERIFICATION_CODE_LENGTH,
} from './constants';

export const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);
const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH);
export const newPasswordSchema = passwordSchema.max(MAX_PASSWORD_LENGTH);
const verificationCodeSchema = z.string().length(VERIFICATION_CODE_LENGTH);

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type Login = z.infer<typeof loginSchema>;

export const twoStepCodeSchema = z.object({
  code: z.string().trim().min(1),
});

export type TwoStepCode = z.infer<typeof twoStepCodeSchema>;

export const currentPasswordSchema = z.object({
  password: z.string().min(1),
});

export type CurrentPassword = z.infer<typeof currentPasswordSchema>;

export const registerSchema = z
  .object({
    name: nameSchema,
    email: z.email(),
    password: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
  });

export type Register = z.infer<typeof registerSchema>;

export const signUpSchema = z.object({
  name: nameSchema,
  email: z.email(),
  password: newPasswordSchema,
});

export type SignUp = z.infer<typeof signUpSchema>;

export const signUpAnswerSchema = z.object({
  user: z.object({ id: z.string() }),
});

export type SignUpAnswer = z.infer<typeof signUpAnswerSchema>;

export const createdUserSchema = z.object({
  user: z.object({ name: z.string(), email: z.email() }),
});

export type CreatedUser = z.infer<typeof createdUserSchema>;

export const verifySchema = z.object({
  email: z.email(),
  code: verificationCodeSchema,
});

export type Verify = z.infer<typeof verifySchema>;

export const forgotPasswordSchema = z.object({
  email: z.email(),
});

export type ForgotPassword = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    email: z.email(),
    code: verificationCodeSchema,
    password: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
  });

export type ResetPassword = z.infer<typeof resetPasswordSchema>;

export const changeEmailSchema = z.object({
  newEmail: z.email(),
});

export type ChangeEmail = z.infer<typeof changeEmailSchema>;

export const confirmEmailChangeSchema = z.object({
  newEmail: z.email(),
  code: verificationCodeSchema,
});

export type ConfirmEmailChange = z.infer<typeof confirmEmailChangeSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
  });

export type ChangePassword = z.infer<typeof changePasswordSchema>;
