import { describe, expect, test } from 'vitest';

import { MAX_NAME_LENGTH } from '@/features/auth/constants';

import {
  createUserSchema,
  removeUserSchema,
  updateProfileSchema,
  updateUserSchema,
  type CreateUser,
  type UpdateProfile,
  type UpdateUser,
} from './validators';

describe('User Validators', () => {
  describe('createUserSchema', () => {
    const validData: CreateUser = {
      name: 'John Doe',
      email: 'john@example.com',
      role: 'USER',
    };

    test('accepts valid user data', () => {
      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('rejects a name longer than the limit', () => {
      const name = 'a'.repeat(MAX_NAME_LENGTH);

      expect(createUserSchema.safeParse({ ...validData, name }).success).toBe(
        true,
      );
      expect(
        createUserSchema.safeParse({ ...validData, name: `${name}a` }).success,
      ).toBe(false);
    });

    test.each(['USER', 'EMPLOYEE', 'ADMIN'])('accepts the %s role', (role) => {
      const result = createUserSchema.safeParse({ ...validData, role });
      expect(result.success).toBe(true);
    });

    test('rejects an unknown role', () => {
      const result = createUserSchema.safeParse({
        ...validData,
        role: 'SUPERADMIN',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('role');
      }
    });

    test('rejects an empty name', () => {
      const result = createUserSchema.safeParse({ ...validData, name: '  ' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects an invalid email', () => {
      const result = createUserSchema.safeParse({
        ...validData,
        email: 'invalid-email',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });
  });

  describe('updateUserSchema', () => {
    const validData: UpdateUser = {
      name: 'John Doe',
      email: 'john@example.com',
      role: 'EMPLOYEE',
    };

    test('accepts valid update data', () => {
      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('strips unknown fields so they never reach the update', () => {
      const result = updateUserSchema.safeParse({
        ...validData,
        id: 'other-user',
        emailVerified: true,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('rejects an invalid email', () => {
      const result = updateUserSchema.safeParse({
        ...validData,
        email: 'invalid-email',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('removeUserSchema', () => {
    test('accepts a user id', () => {
      const result = removeUserSchema.safeParse({ userId: 'user-1' });
      expect(result.success).toBe(true);
    });

    test('rejects a missing user id', () => {
      const result = removeUserSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe('updateProfileSchema', () => {
    test('accepts and trims a name', () => {
      const validData: UpdateProfile = { name: '  John Doe  ' };

      const result = updateProfileSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('John Doe');
      }
    });

    test('rejects an empty name after trimming', () => {
      const result = updateProfileSchema.safeParse({ name: '   ' });
      expect(result.success).toBe(false);
    });
  });
});
