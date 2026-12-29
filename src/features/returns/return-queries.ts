import 'server-only';

import { and, eq } from 'drizzle-orm';

import { returnRequests } from './schema';

export const isApprovedReturn = and(
  eq(returnRequests.type, 'RETURN'),
  eq(returnRequests.status, 'APPROVED'),
);
