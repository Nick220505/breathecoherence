import { afterEach, expect, test, vi } from 'vitest';

import { reportError } from '@/lib/error-alerts';

import { activityRepository } from './repository';
import { activityService } from './service';
import type { ActivityEntry } from './types';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));
vi.mock('./repository', () => ({
  activityRepository: { create: vi.fn(), count: vi.fn(), findMany: vi.fn() },
}));

const entry: ActivityEntry = {
  action: 'ORDER_STATUS_CHANGED',
  staffId: 'staff-1',
  entityId: 'order-1',
  previousValue: 'PAID',
  newValue: 'SHIPPED',
};

afterEach(() => {
  vi.resetAllMocks();
});

test('saves the entries', async () => {
  await activityService.record(entry);

  expect(activityRepository.create).toHaveBeenCalledWith([entry]);
});

test('does nothing when nothing changed', async () => {
  await activityService.record();

  expect(activityRepository.create).not.toHaveBeenCalled();
});

test('sends an alert instead of failing the change that is already done', async () => {
  const error = new Error('Connection lost');
  vi.mocked(activityRepository.create).mockRejectedValue(error);

  await expect(activityService.record(entry)).resolves.toBeUndefined();
  expect(reportError).toHaveBeenCalledWith(expect.any(String), error);
});

test('reads one page', async () => {
  vi.mocked(activityRepository.count).mockResolvedValue(51);
  vi.mocked(activityRepository.findMany).mockResolvedValue([]);

  await expect(activityService.getPage(2)).resolves.toEqual({
    items: [],
    page: 2,
    pageCount: 2,
  });
  expect(activityRepository.findMany).toHaveBeenCalledWith({
    limit: 50,
    offset: 50,
  });
});
