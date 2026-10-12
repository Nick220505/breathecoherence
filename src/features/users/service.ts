import 'server-only';

import { hash } from 'bcryptjs';

import { BCRYPT_SALT_ROUNDS } from '@/features/auth/constants';

import { UserHasOrdersError, UserNotFoundError } from './errors';
import { userRepository } from './repository';
import type {
  UserFilters,
  UserSummary,
  UserVerification,
  UserWithPassword,
} from './types';
import type { CreateUser, UpdateUser } from './validators';

export const userService = {
  async getAll(filters?: UserFilters): Promise<UserSummary[]> {
    const users = await userRepository.findMany(filters);
    return users;
  },

  async getCount(): Promise<number> {
    const userCount = await userRepository.count();
    return userCount;
  },

  async getById(id: string): Promise<UserSummary> {
    const user = await userRepository.findById(id);
    if (!user) throw new UserNotFoundError();
    return user;
  },

  async getByEmail(email: string): Promise<UserSummary | undefined> {
    const user = await userRepository.findByEmail(email);
    return user;
  },

  async getByEmailAndVerifyToken(
    email: string,
    verifyToken: string,
  ): Promise<UserVerification | undefined> {
    const user = await userRepository.findByEmailAndVerifyToken({
      email,
      verifyToken,
    });
    return user;
  },

  async getByEmailWithPassword(
    email: string,
  ): Promise<UserWithPassword | undefined> {
    const user = await userRepository.findByEmailWithPassword(email);
    return user;
  },

  async create(data: CreateUser): Promise<UserSummary> {
    const requiresEmailVerification = Boolean(data.verifyToken);
    const hashedPassword = await hash(data.password, BCRYPT_SALT_ROUNDS);

    const user = await userRepository.create({
      ...data,
      password: hashedPassword,
      emailVerified: !requiresEmailVerification,
    });
    return user;
  },

  async update(id: string, data: UpdateUser): Promise<UserSummary> {
    const updatedUser = await userRepository.update(id, data);
    if (!updatedUser) throw new UserNotFoundError();
    return updatedUser;
  },

  async delete(id: string): Promise<UserSummary> {
    const hasOrders = await userRepository.hasOrders(id);
    if (hasOrders) throw new UserHasOrdersError();

    const deletedUser = await userRepository.delete(id);
    if (!deletedUser) throw new UserNotFoundError();
    return deletedUser;
  },
};
