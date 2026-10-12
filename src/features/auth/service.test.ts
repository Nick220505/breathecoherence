import { beforeEach, describe, expect, test, vi } from 'vitest';

import { compare } from 'bcryptjs';
import { sendEmail } from '@/lib/email';
import { userService } from '@/features/users/service';

import {
  EmailNotVerifiedError,
  EmailSendFailedError,
  InvalidCredentialsError,
  InvalidVerificationError,
  UserExistsError,
} from './errors';
import { authService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('bcryptjs', () => ({
  compare: vi.fn(),
}));
vi.mock('@/lib/email', () => ({
  sendEmail: vi.fn(),
}));
vi.mock('@/features/users/service');
vi.mock('@/components/email-templates/verification-email', () => ({
  VerificationEmail: vi.fn(() => ({
    props: {
      verificationCode: '123456',
      companyName: 'Breathe Coherence',
    },
  })),
}));

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('register', () => {
    test('creates a user and sends a verification email', async () => {
      const mockUser = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.findByEmail).mockResolvedValue(undefined);
      vi.mocked(userService.create).mockResolvedValue(mockUser as never);
      vi.mocked(sendEmail).mockResolvedValue({ id: 'test-id' } as never);

      const result = await authService.register({
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      });

      expect(result).toEqual(mockUser);
      expect(userService.findByEmail).toHaveBeenCalledWith('john@example.com');
      expect(userService.create).toHaveBeenCalledTimes(1);
      expect(sendEmail).toHaveBeenCalledTimes(1);
    });

    test('throws UserExistsError when user already exists', async () => {
      vi.mocked(userService.findByEmail).mockResolvedValue({
        id: '1',
        email: 'john@example.com',
      } as never);

      await expect(
        authService.register({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
          confirmPassword: 'password123',
        }),
      ).rejects.toThrow(UserExistsError);
      expect(userService.create).not.toHaveBeenCalled();
    });
  });

  describe('verify', () => {
    test('marks the user as verified with a valid code', async () => {
      const existingUser = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        emailVerified: false,
        verifyToken: '123456',
        verifyTokenExpiry: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const updatedUser = {
        ...existingUser,
        emailVerified: true,
        verifyToken: null,
        verifyTokenExpiry: null,
      };

      vi.mocked(userService.findByEmailAndVerifyToken).mockResolvedValue(
        existingUser as never,
      );
      vi.mocked(userService.update).mockResolvedValue(updatedUser as never);

      const result = await authService.verify({
        email: 'john@example.com',
        code: '123456',
      });

      expect(result).toEqual(updatedUser);
      expect(userService.update).toHaveBeenCalledWith('1', {
        emailVerified: true,
        verifyToken: null,
        verifyTokenExpiry: null,
      });
    });

    test('throws InvalidVerificationError when the code is invalid', async () => {
      vi.mocked(userService.findByEmailAndVerifyToken).mockResolvedValue(
        undefined,
      );

      await expect(
        authService.verify({
          email: 'john@example.com',
          code: '000000',
        }),
      ).rejects.toThrow(InvalidVerificationError);
      expect(userService.update).not.toHaveBeenCalled();
    });

    test('throws InvalidVerificationError when the code has expired', async () => {
      vi.mocked(userService.findByEmailAndVerifyToken).mockResolvedValue({
        id: '1',
        verifyTokenExpiry: new Date(Date.now() - 60_000),
      });

      await expect(
        authService.verify({
          email: 'john@example.com',
          code: '123456',
        }),
      ).rejects.toThrow(InvalidVerificationError);
      expect(userService.update).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    test('returns the authenticated user when credentials are valid', async () => {
      const userWithPassword = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        password: 'hashedPassword',
        role: 'USER',
        emailVerified: true,
        verifyToken: null,
        verifyTokenExpiry: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.findByEmailWithPassword).mockResolvedValue(
        userWithPassword as never,
      );
      vi.mocked(compare).mockResolvedValue(true as never);

      const result = await authService.login({
        email: 'john@example.com',
        password: 'password123',
      });

      expect(result).toEqual({
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
      });
    });

    test('throws InvalidCredentialsError when password does not match', async () => {
      vi.mocked(userService.findByEmailWithPassword).mockResolvedValue({
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        password: 'hashedPassword',
        role: 'USER',
        emailVerified: true,
        verifyToken: null,
        verifyTokenExpiry: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
      vi.mocked(compare).mockResolvedValue(false as never);

      await expect(
        authService.login({
          email: 'john@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(InvalidCredentialsError);
    });

    test('throws EmailNotVerifiedError when the email is not verified', async () => {
      vi.mocked(userService.findByEmailWithPassword).mockResolvedValue({
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        password: 'hashedPassword',
        role: 'USER',
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      vi.mocked(compare).mockResolvedValue(true as never);

      await expect(
        authService.login({
          email: 'john@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(EmailNotVerifiedError);
    });
  });

  describe('sendVerificationEmail', () => {
    test('throws EmailSendFailedError when the email provider fails', async () => {
      vi.mocked(sendEmail).mockRejectedValue(new Error('SMTP failure'));

      await expect(
        authService.sendVerificationEmail('john@example.com', '123456'),
      ).rejects.toThrow(EmailSendFailedError);
    });
  });
});
