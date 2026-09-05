import 'server-only';

import { hash } from 'bcryptjs';

import { UserHasOrdersError } from './errors';
import { userRepository } from './repository';
import type { CreateUser, UpdateUser, UserSummary } from './validators';

export const userService = {
  getAll(): Promise<UserSummary[]> {
    return userRepository.findMany();
  },

  getCount(): Promise<number> {
    return userRepository.count();
  },

  findByEmail(email: string) {
    return userRepository.findByEmail(email);
  },

  findByEmailAndVerifyToken(email: string, verifyToken: string) {
    return userRepository.findByEmailAndVerifyToken(email, verifyToken);
  },

  findByEmailWithPassword(email: string) {
    return userRepository.findByEmailWithPassword(email);
  },

  async create(data: CreateUser): Promise<UserSummary> {
    return userRepository.create({
      ...data,
      password: await hash(data.password, 12),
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
