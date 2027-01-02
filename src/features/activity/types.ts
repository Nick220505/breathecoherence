import type { ActivityLog } from './schema';

export interface ActivityEntry extends Pick<
  ActivityLog,
  'action' | 'entityId'
> {
  staffId: string;
  entityName?: string;
  previousValue?: string | number;
  newValue?: string | number;
}
