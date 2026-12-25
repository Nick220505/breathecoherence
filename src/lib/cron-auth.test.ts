import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { rejectUnauthorizedCron } from './cron-auth';

const buildRequest = (authorization?: string) =>
  new NextRequest('http://localhost/api/cron/job', {
    headers: authorization ? { authorization } : {},
  });

describe('rejectUnauthorizedCron', () => {
  beforeEach(() => {
    vi.stubEnv('CRON_SECRET', 'test-cron-secret');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test('lets the scheduler in', () => {
    expect(
      rejectUnauthorizedCron(buildRequest('Bearer test-cron-secret')),
    ).toBeUndefined();
  });

  test.each([undefined, 'Bearer another-secret', 'test-cron-secret'])(
    'rejects the authorization %s',
    (authorization) => {
      expect(rejectUnauthorizedCron(buildRequest(authorization))?.status).toBe(
        401,
      );
    },
  );

  test('lets nobody in without a configured secret', () => {
    vi.stubEnv('CRON_SECRET', '');

    expect(rejectUnauthorizedCron(buildRequest('Bearer '))?.status).toBe(500);
  });
});
