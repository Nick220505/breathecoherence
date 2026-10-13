import { beforeEach, describe, expect, test, vi } from 'vitest';

import { userRepository } from './repository';
import { userService } from './service';
import type { UserSummary } from './types';

vi.mock('server-only', () => ({}));
vi.mock('./repository');

describe('UserService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAll', () => {
    test('returns user summaries', async () => {
      const mockUsers: UserSummary[] = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          role: 'ADMIN',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(userRepository.findMany).mockResolvedValue(mockUsers);

      const result = await userService.getAll();
      expect(result).toEqual(mockUsers);
      expect(userRepository.findMany).toHaveBeenCalledTimes(1);
    });

    test('passes filters to the repository', async () => {
      vi.mocked(userRepository.findMany).mockResolvedValue([]);

      await userService.getAll({ limit: 5 });
      expect(userRepository.findMany).toHaveBeenCalledWith({ limit: 5 });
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

  describe('hasOrders', () => {
    test('returns true when the user has orders', async () => {
      vi.mocked(userRepository.hasOrders).mockResolvedValue(true);

      const result = await userService.hasOrders('1');
      expect(result).toBe(true);
      expect(userRepository.hasOrders).toHaveBeenCalledWith('1');
    });

    test('returns false when the user has no orders', async () => {
      vi.mocked(userRepository.hasOrders).mockResolvedValue(false);

      const result = await userService.hasOrders('1');
      expect(result).toBe(false);
    });
  });
});
