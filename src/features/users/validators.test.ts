import { describe, expect, test } from 'vitest';
import {
  createUserSchema,
  updateUserSchema,
  profileUpdateSchema,
  type CreateUser,
  type UpdateUser,
  type ProfileUpdate,
} from './validators';

describe('User Validators', () => {
  describe('createUserSchema', () => {
    test('accepts valid user data', () => {
      const validData: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };

      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts user data without role', () => {
      const validData: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe(validData.name);
        expect(result.data.email).toBe(validData.email);
        expect(result.data.password).toBe(validData.password);
        expect(result.data.role).toBeUndefined();
      }
    });

    test('accepts user data with verifyToken', () => {
      const validData: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        verifyToken: 'token123',
        verifyTokenExpiry: new Date('2024-12-31'),
      };

      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.verifyToken).toBe(validData.verifyToken);
        expect(result.data.verifyTokenExpiry).toEqual(
          validData.verifyTokenExpiry,
        );
      }
    });

    test('rejects empty name', () => {
      const invalidData: Partial<CreateUser> = {
        name: '',
        email: 'john@example.com',
        password: 'password123',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects missing name', () => {
      const invalidData: Partial<CreateUser> = {
        email: 'john@example.com',
        password: 'password123',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects invalid email', () => {
      const invalidData: Partial<CreateUser> = {
        name: 'John Doe',
        email: 'invalid-email',
        password: 'password123',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });

    test('rejects missing email', () => {
      const invalidData: Partial<CreateUser> = {
        name: 'John Doe',
        password: 'password123',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });

    test('rejects short password', () => {
      const invalidData: Partial<CreateUser> = {
        name: 'John Doe',
        email: 'john@example.com',
        password: '12345',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
      }
    });

    test('rejects missing password', () => {
      const invalidData: Partial<CreateUser> = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
      }
    });

    test('rejects invalid role', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'INVALID_ROLE',
      };

      const result = createUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('role');
      }
    });

    test('accepts ADMIN role', () => {
      const validData: CreateUser = {
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'password123',
        role: 'ADMIN',
      };

      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe('ADMIN');
      }
    });

    test('accepts EMPLOYEE role', () => {
      const validData: CreateUser = {
        name: 'Employee User',
        email: 'employee@example.com',
        password: 'password123',
        role: 'EMPLOYEE',
      };

      const result = createUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe('EMPLOYEE');
      }
    });
  });

  describe('updateUserSchema', () => {
    test('accepts valid update data with id', () => {
      const validData: UpdateUser = {
        id: '1',
        name: 'Updated Name',
        email: 'updated@example.com',
        role: 'ADMIN',
      };

      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts partial update data', () => {
      const validData: UpdateUser = {
        id: '1',
        name: 'Updated Name',
      };

      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe('1');
        expect(result.data.name).toBe('Updated Name');
        expect(result.data.email).toBeUndefined();
      }
    });

    test('rejects missing id', () => {
      const invalidData: Partial<UpdateUser> = {
        name: 'Updated Name',
      };

      const result = updateUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('id');
      }
    });

    test('rejects empty name when provided', () => {
      const invalidData: Partial<UpdateUser> = {
        id: '1',
        name: '',
      };

      const result = updateUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects invalid email when provided', () => {
      const invalidData: Partial<UpdateUser> = {
        id: '1',
        email: 'invalid-email',
      };

      const result = updateUserSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });

    test('accepts emailVerified boolean', () => {
      const validData: UpdateUser = {
        id: '1',
        emailVerified: true,
      };

      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.emailVerified).toBe(true);
      }
    });

    test('accepts nullable verifyToken', () => {
      const validData: UpdateUser = {
        id: '1',
        verifyToken: null,
      };

      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.verifyToken).toBeNull();
      }
    });

    test('accepts nullable verifyTokenExpiry', () => {
      const validData: UpdateUser = {
        id: '1',
        verifyTokenExpiry: null,
      };

      const result = updateUserSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.verifyTokenExpiry).toBeNull();
      }
    });
  });

  describe('profileUpdateSchema', () => {
    test('accepts valid profile update data', () => {
      const validData: ProfileUpdate = {
        name: 'Updated Name',
        email: 'updated@example.com',
      };

      const result = profileUpdateSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('trims whitespace from name', () => {
      const validData: ProfileUpdate = {
        name: '  Updated Name  ',
        email: 'updated@example.com',
      };

      const result = profileUpdateSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('Updated Name');
      }
    });

    test('rejects empty name after trimming', () => {
      const invalidData: Partial<ProfileUpdate> = {
        name: '   ',
        email: 'updated@example.com',
      };

      const result = profileUpdateSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects missing name', () => {
      const invalidData: Partial<ProfileUpdate> = {
        email: 'updated@example.com',
      };

      const result = profileUpdateSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects invalid email', () => {
      const invalidData: Partial<ProfileUpdate> = {
        name: 'Updated Name',
        email: 'invalid-email',
      };

      const result = profileUpdateSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });

    test('rejects missing email', () => {
      const invalidData: Partial<ProfileUpdate> = {
        name: 'Updated Name',
      };

      const result = profileUpdateSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });
  });

  describe('Type inference', () => {
    test('CreateUser type matches schema inference', () => {
      const data: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };
      expect(data).toBeDefined();
    });

    test('UpdateUser type matches schema inference', () => {
      const data: UpdateUser = {
        id: '1',
        name: 'Updated Name',
      };
      expect(data).toBeDefined();
    });

    test('ProfileUpdate type matches schema inference', () => {
      const data: ProfileUpdate = {
        name: 'Updated Name',
        email: 'updated@example.com',
      };
      expect(data).toBeDefined();
    });
  });
});
