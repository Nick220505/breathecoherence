import 'server-only';

import { hash } from 'bcryptjs';

import { BCRYPT_SALT_ROUNDS } from '@/features/auth/constants';

import { UserHasOrdersError, UserNotFoundError } from './errors';
import { userRepository } from './repository';
import type { CreateUser, UpdateUser } from './validators';
import type { UserSummary, UserVerification, UserWithPassword } from './types';

export const userService = {
  getAll(): Promise<UserSummary[]> {
    return userRepository.findMany();
  },

  getCount(): Promise<number> {
    return userRepository.count();
  },

  async getById(id: string): Promise<UserSummary> {
    const user = await userRepository.findById(id);
    if (!user) {
      throw new UserNotFoundError();
    }
    return user;
  },

  findByEmail(email: string): Promise<UserSummary | undefined> {
    return userRepository.findByEmail(email);
  },

  findByEmailAndVerifyToken(
    email: string,
    verifyToken: string,
  ): Promise<UserVerification | undefined> {
    return userRepository.findByEmailAndVerifyToken(email, verifyToken);
  },

  findByEmailWithPassword(
    email: string,
  ): Promise<UserWithPassword | undefined> {
    return userRepository.findByEmailWithPassword(email);
  },

  async create(data: CreateUser): Promise<UserSummary> {
    const requiresEmailVerification = Boolean(data.verifyToken);

    return userRepository.create({
      ...data,
      password: await hash(data.password, BCRYPT_SALT_ROUNDS),
      emailVerified: !requiresEmailVerification,
    });
  },

  async update(id: string, data: Omit<UpdateUser, 'id'>): Promise<UserSummary> {
    const updatedUser = await userRepository.update(id, data);
    if (!updatedUser) throw new UserNotFoundError();
    return updatedUser;
  },

  async delete(id: string): Promise<UserSummary> {
    const hasOrders = await userRepository.hasOrders(id);

    if (hasOrders) {
      throw new UserHasOrdersError();
    }

    const deletedUser = await userRepository.delete(id);
    if (!deletedUser) throw new UserNotFoundError();
    return deletedUser;
  },
};
