import 'server-only';

import type { Locale } from 'next-intl';

import { userRepository } from './repository';
import type { UserFilters, UserSummary } from './types';

export const userService = {
  async getAll(filters?: UserFilters): Promise<UserSummary[]> {
    const users = await userRepository.findMany(filters);
    return users;
  },

  async getCount(): Promise<number> {
    const userCount = await userRepository.count();
    return userCount;
  },

  async hasOrders(userId: string): Promise<boolean> {
    const hasOrders = await userRepository.hasOrders(userId);
    return hasOrders;
  },

  async updateLocale(userId: string, locale: Locale): Promise<void> {
    await userRepository.updateLocale({ userId, locale });
  },
};
