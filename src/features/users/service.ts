import 'server-only';

import { hash } from 'bcryptjs';

import { BCRYPT_SALT_ROUNDS } from '@/features/auth/constants';

import { UserHasOrdersError, UserNotFoundError } from './errors';
import { userRepository } from './repository';
import type { CreateUser, UpdateUser } from './validators';
import type { User } from './schema';
import type { UserSummary, UserWithPassword } from './types';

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

  findByEmail(email: string): Promise<User | null> {
    return userRepository.findByEmail(email);
  },

  findByEmailAndVerifyToken(
    email: string,
    verifyToken: string,
  ): Promise<User | null> {
    return userRepository.findByEmailAndVerifyToken(email, verifyToken);
  },

  findByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    return userRepository.findByEmailWithPassword(email);
  },

  async create(data: CreateUser): Promise<UserSummary> {
    return userRepository.create({
      ...data,
      password: await hash(data.password, BCRYPT_SALT_ROUNDS),
    });
  },

  update(id: string, data: Omit<UpdateUser, 'id'>): Promise<UserSummary> {
    return userRepository.update(id, data);
  },

  async delete(id: string): Promise<UserSummary> {
    const hasOrders = await userRepository.hasOrders(id);

    if (hasOrders) {
      throw new UserHasOrdersError();
    }

    return userRepository.delete(id);
  },
};
