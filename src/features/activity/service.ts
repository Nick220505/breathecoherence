import 'server-only';

import { reportError } from '@/lib/error-alerts';
import { getPageRange, type Page } from '@/lib/pagination';

import { activityRepository } from './repository';
import type { ActivityLog } from './schema';
import type { ActivityEntry } from './types';

export const activityService = {
  async getPage(requestedPage: number): Promise<Page<ActivityLog>> {
    const entryCount = await activityRepository.count();
    const { page, pageCount, limit, offset } = getPageRange(
      entryCount,
      requestedPage,
    );
    const items = await activityRepository.findMany({ limit, offset });
    return { items, page, pageCount };
  },

  /**
   * Call it after the change is saved. It never fails: the change is already
   * done, so an entry that cannot be saved sends an alert instead.
   */
  async record(...entries: ActivityEntry[]): Promise<void> {
    if (entries.length === 0) return;
    try {
      await activityRepository.create(entries);
    } catch (error) {
      reportError('Failed to save the activity of the staff:', error);
    }
  },
};
