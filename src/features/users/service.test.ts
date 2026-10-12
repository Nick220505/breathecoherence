import { describe, expect, test, vi, beforeEach } from 'vitest';
import { userService } from './service';
import { userRepository } from './repository';
import { UserNotFoundError, UserHasOrdersError } from './errors';
import type { CreateUser, UpdateUser } from './validators';
import type { UserVerification, UserWithPassword } from './types';
import type { User } from './schema';

vi.mock('bcryptjs', () => ({
  hash: vi.fn((password: string, rounds: number) =>
    Promise.resolve(`hashed_${password}_${rounds}`),
  ),
  compare: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('./repository');

describe('UserService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAll', () => {
    test('returns user summaries', async () => {
      const mockUsers: User[] = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
          emailVerified: false,
          verifyToken: null,
          verifyTokenExpiry: null,
          password: 'hashed_password',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          role: 'ADMIN',
          emailVerified: false,
          verifyToken: null,
          verifyTokenExpiry: null,
          password: 'hashed_password',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(userRepository.findMany).mockResolvedValue(mockUsers);

      const result = await userService.getAll();
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('1');
      expect(result[0].name).toBe('John Doe');
      expect(result[1].id).toBe('2');
      expect(result[1].name).toBe('Jane Doe');
      expect(userRepository.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('getCount', () => {
    test('returns user count', async () => {
      vi.mocked(userRepository.count).mockResolvedValue(5);

      const result = await userService.getCount();
      expect(result).toBe(5);
      expect(userRepository.count).toHaveBeenCalledTimes(1);
    });
  });

  describe('getById', () => {
    test('returns user when found', async () => {
      const mockUser: User = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(userRepository.findById).mockResolvedValue(mockUser);

      const result = await userService.getById('1');
      expect(result.id).toBe(mockUser.id);
      expect(result.name).toBe(mockUser.name);
      expect(result.email).toBe(mockUser.email);
      expect(result.role).toBe(mockUser.role);
      expect(userRepository.findById).toHaveBeenCalledWith('1');
    });

    test('throws UserNotFoundError when user not found', async () => {
      vi.mocked(userRepository.findById).mockResolvedValue(undefined);

      await expect(userService.getById('999')).rejects.toThrow(
        UserNotFoundError,
      );
      expect(userRepository.findById).toHaveBeenCalledWith('999');
    });
  });

  describe('getByEmail', () => {
    test('returns user when found', async () => {
      const mockUser: User = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);

      const result = await userService.getByEmail('john@example.com');
      expect(result).not.toBeNull();
      expect(result?.id).toBe(mockUser.id);
      expect(result?.name).toBe(mockUser.name);
      expect(result?.email).toBe(mockUser.email);
      expect(result?.role).toBe(mockUser.role);
      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        'john@example.com',
      );
    });

    test('returns undefined when user not found', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(undefined);

      const result = await userService.getByEmail('nonexistent@example.com');
      expect(result).toBeUndefined();
      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        'nonexistent@example.com',
      );
    });
  });

  describe('getByEmailAndVerifyToken', () => {
    test('returns the verification record when found with matching token', async () => {
      const mockVerification: UserVerification = {
        id: '1',
        verifyTokenExpiry: new Date('2030-01-01T00:00:00Z'),
      };
      vi.mocked(userRepository.findByEmailAndVerifyToken).mockResolvedValue(
        mockVerification,
      );

      const result = await userService.getByEmailAndVerifyToken(
        'john@example.com',
        'token123',
      );
      expect(result).toEqual(mockVerification);
      expect(userRepository.findByEmailAndVerifyToken).toHaveBeenCalledWith({
        email: 'john@example.com',
        verifyToken: 'token123',
      });
    });

    test('returns undefined when user not found', async () => {
      vi.mocked(userRepository.findByEmailAndVerifyToken).mockResolvedValue(
        undefined,
      );

      const result = await userService.getByEmailAndVerifyToken(
        'john@example.com',
        'wrong_token',
      );
      expect(result).toBeUndefined();
      expect(userRepository.findByEmailAndVerifyToken).toHaveBeenCalledWith({
        email: 'john@example.com',
        verifyToken: 'wrong_token',
      });
    });
  });

  describe('getByEmailWithPassword', () => {
    test('returns user with password when found', async () => {
      const mockUser: UserWithPassword = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        password: 'hashed_password',
        role: 'USER',
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(userRepository.findByEmailWithPassword).mockResolvedValue(
        mockUser,
      );

      const result =
        await userService.getByEmailWithPassword('john@example.com');
      expect(result).not.toBeNull();
      expect(result?.id).toBe(mockUser.id);
      expect(result?.name).toBe(mockUser.name);
      expect(result?.email).toBe(mockUser.email);
      expect(result?.password).toBe(mockUser.password);
      expect(result?.role).toBe(mockUser.role);
      expect(userRepository.findByEmailWithPassword).toHaveBeenCalledWith(
        'john@example.com',
      );
    });

    test('returns undefined when user not found', async () => {
      vi.mocked(userRepository.findByEmailWithPassword).mockResolvedValue(
        undefined,
      );

      const result = await userService.getByEmailWithPassword(
        'nonexistent@example.com',
      );
      expect(result).toBeUndefined();
      expect(userRepository.findByEmailWithPassword).toHaveBeenCalledWith(
        'nonexistent@example.com',
      );
    });
  });

  describe('create', () => {
    test('creates user with hashed password', async () => {
      const userData: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };

      const mockCreatedUser: User = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password123_12',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userRepository.create).mockResolvedValue(mockCreatedUser);

      const result = await userService.create(userData);
      expect(result.id).toBe(mockCreatedUser.id);
      expect(result.name).toBe(mockCreatedUser.name);
      expect(result.email).toBe(mockCreatedUser.email);
      expect(result.role).toBe(mockCreatedUser.role);
      expect(userRepository.create).toHaveBeenCalledWith({
        ...userData,
        password: 'hashed_password123_12',
        emailVerified: true,
      });
    });

    test('creates user without role', async () => {
      const userData: CreateUser = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      const mockCreatedUser: User = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password123_12',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userRepository.create).mockResolvedValue(mockCreatedUser);

      const result = await userService.create(userData);
      expect(result.id).toBe(mockCreatedUser.id);
      expect(result.name).toBe(mockCreatedUser.name);
      expect(result.email).toBe(mockCreatedUser.email);
      expect(result.role).toBe(mockCreatedUser.role);
      expect(userRepository.create).toHaveBeenCalledWith({
        ...userData,
        password: 'hashed_password123_12',
        emailVerified: true,
      });
    });
  });

  describe('update', () => {
    test('updates user successfully', async () => {
      const updateData: UpdateUser = {
        name: 'Updated Name',
        email: 'updated@example.com',
      };

      const mockUpdatedUser: User = {
        id: '1',
        name: 'Updated Name',
        email: 'updated@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userRepository.update).mockResolvedValue(mockUpdatedUser);

      const result = await userService.update('1', updateData);
      expect(result.id).toBe(mockUpdatedUser.id);
      expect(result.name).toBe(mockUpdatedUser.name);
      expect(result.email).toBe(mockUpdatedUser.email);
      expect(result.role).toBe(mockUpdatedUser.role);
      expect(userRepository.update).toHaveBeenCalledWith('1', updateData);
    });

    test('updates user with partial data', async () => {
      const updateData: UpdateUser = {
        name: 'Updated Name',
      };

      const mockUpdatedUser: User = {
        id: '1',
        name: 'Updated Name',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userRepository.update).mockResolvedValue(mockUpdatedUser);

      const result = await userService.update('1', updateData);
      expect(result.id).toBe(mockUpdatedUser.id);
      expect(result.name).toBe(mockUpdatedUser.name);
      expect(result.email).toBe(mockUpdatedUser.email);
      expect(result.role).toBe(mockUpdatedUser.role);
      expect(userRepository.update).toHaveBeenCalledWith('1', updateData);
    });
  });

  describe('delete', () => {
    test('deletes user successfully when no orders exist', async () => {
      const mockUser: User = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: null,
        verifyTokenExpiry: null,
        password: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userRepository.hasOrders).mockResolvedValue(false);
      vi.mocked(userRepository.delete).mockResolvedValue(mockUser);

      const result = await userService.delete('1');
      expect(result.id).toBe(mockUser.id);
      expect(result.name).toBe(mockUser.name);
      expect(result.email).toBe(mockUser.email);
      expect(result.role).toBe(mockUser.role);
      expect(userRepository.hasOrders).toHaveBeenCalledWith('1');
      expect(userRepository.delete).toHaveBeenCalledWith('1');
    });

    test('throws UserHasOrdersError when user has orders', async () => {
      vi.mocked(userRepository.hasOrders).mockResolvedValue(true);

      await expect(userService.delete('1')).rejects.toThrow(UserHasOrdersError);
      expect(userRepository.hasOrders).toHaveBeenCalledWith('1');
      expect(userRepository.delete).not.toHaveBeenCalled();
    });

    test('throws UserNotFoundError when the user does not exist', async () => {
      vi.mocked(userRepository.hasOrders).mockResolvedValue(false);
      vi.mocked(userRepository.delete).mockResolvedValue(undefined);

      await expect(userService.delete('missing')).rejects.toThrow(
        UserNotFoundError,
      );
    });
  });

  describe('email verification on create', () => {
    test('requires verification when a verification token is provided', async () => {
      vi.mocked(userRepository.create).mockResolvedValue({
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await userService.create({
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        verifyToken: '123456',
        verifyTokenExpiry: new Date(),
      });

      expect(userRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ emailVerified: false }),
      );
    });
  });

  describe('update not found', () => {
    test('throws UserNotFoundError when the user does not exist', async () => {
      vi.mocked(userRepository.update).mockResolvedValue(undefined);

      await expect(
        userService.update('missing', { name: 'Name' }),
      ).rejects.toThrow(UserNotFoundError);
    });
  });
});
