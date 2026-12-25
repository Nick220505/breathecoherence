import { describe, expect, test } from 'vitest';

import {
  changeEmailSchema,
  changePasswordSchema,
  confirmEmailChangeSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifySchema,
  type ChangePassword,
  type Login,
  type Register,
  type ResetPassword,
  type Verify,
} from './validators';

describe('Auth Validators', () => {
  describe('loginSchema', () => {
    test('accepts valid login data', () => {
      const validData: Login = {
        email: 'john@example.com',
        password: 'password123',
      };

      const result = loginSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('rejects invalid email', () => {
      const invalidData = {
        email: 'invalid-email',
        password: 'password123',
      };

      const result = loginSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('email');
      }
    });

    test('rejects empty password', () => {
      const invalidData = {
        email: 'john@example.com',
        password: '',
      };

      const result = loginSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('password');
      }
    });
  });

  describe('registerSchema', () => {
    test('accepts valid registration data', () => {
      const validData: Register = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      };

      const result = registerSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('rejects mismatched confirmPassword', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        confirmPassword: 'different-password',
      };

      const result = registerSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('confirmPassword');
      }
    });

    test('rejects a password shorter than 8 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: '1234567',
        confirmPassword: '1234567',
      };

      const result = registerSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('password');
      }
    });
  });

  describe('verifySchema', () => {
    test('accepts valid verification data', () => {
      const validData: Verify = {
        email: 'john@example.com',
        code: '123456',
      };

      const result = verifySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('rejects invalid verification code length', () => {
      const invalidData = {
        email: 'john@example.com',
        code: '12345',
      };

      const result = verifySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('code');
      }
    });

    test('rejects invalid email', () => {
      const invalidData = {
        email: 'not-an-email',
        code: '123456',
      };

      const result = verifySchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('email');
      }
    });
  });

  describe('forgotPasswordSchema', () => {
    test('accepts a valid email', () => {
      const result = forgotPasswordSchema.safeParse({
        email: 'john@example.com',
      });
      expect(result.success).toBe(true);
    });

    test('rejects an invalid email', () => {
      const result = forgotPasswordSchema.safeParse({ email: 'not-an-email' });
      expect(result.success).toBe(false);
    });
  });

  describe('resetPasswordSchema', () => {
    const validData: ResetPassword = {
      email: 'john@example.com',
      code: '123456',
      password: 'new-password',
      confirmPassword: 'new-password',
    };

    test('accepts valid reset data', () => {
      const result = resetPasswordSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    test('rejects mismatched confirmPassword', () => {
      const result = resetPasswordSchema.safeParse({
        ...validData,
        confirmPassword: 'other-password',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('confirmPassword');
      }
    });

    test('rejects a code that is not 6 characters', () => {
      const result = resetPasswordSchema.safeParse({
        ...validData,
        code: '123',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('code');
      }
    });
  });

  describe('changeEmailSchema', () => {
    test('accepts a valid new email', () => {
      const result = changeEmailSchema.safeParse({
        newEmail: 'new@example.com',
      });
      expect(result.success).toBe(true);
    });

    test('rejects an invalid new email', () => {
      const result = changeEmailSchema.safeParse({ newEmail: 'invalid' });
      expect(result.success).toBe(false);
    });
  });

  describe('confirmEmailChangeSchema', () => {
    test('accepts a new email with a 6 digit code', () => {
      const result = confirmEmailChangeSchema.safeParse({
        newEmail: 'new@example.com',
        code: '654321',
      });
      expect(result.success).toBe(true);
    });

    test('rejects a missing code', () => {
      const result = confirmEmailChangeSchema.safeParse({
        newEmail: 'new@example.com',
        code: '',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('changePasswordSchema', () => {
    const validData: ChangePassword = {
      currentPassword: 'current-password',
      newPassword: 'new-password',
      confirmPassword: 'new-password',
    };

    test('accepts valid change password data', () => {
      const result = changePasswordSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    test('rejects an empty current password', () => {
      const result = changePasswordSchema.safeParse({
        ...validData,
        currentPassword: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('currentPassword');
      }
    });

    test('rejects mismatched confirmPassword', () => {
      const result = changePasswordSchema.safeParse({
        ...validData,
        confirmPassword: 'other-password',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('confirmPassword');
      }
    });
  });
});
