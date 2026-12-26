import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getMissingEnvironmentVariables } from '@/lib/environment';
import { sendErrorAlert } from '@/lib/error-alerts';

import { onRequestError, register } from './instrumentation';

vi.mock('@/lib/environment', () => ({
  getMissingEnvironmentVariables: vi.fn(),
}));
vi.mock('@/lib/error-alerts', () => ({ sendErrorAlert: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('starting the server', () => {
  test('is silent when nothing is missing', async () => {
    vi.mocked(getMissingEnvironmentVariables).mockReturnValue([]);

    await register();

    expect(getMissingEnvironmentVariables).toHaveBeenCalledExactlyOnceWith(
      process.env,
    );
    expect(sendErrorAlert).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  test('sends one alert with every variable that is missing', async () => {
    vi.mocked(getMissingEnvironmentVariables).mockReturnValue([
      'CRON_SECRET (needed for scheduled jobs)',
      'EMAIL_FROM (needed for every email)',
    ]);

    await register();

    const title = 'Some environment variables are missing';
    const message =
      'CRON_SECRET (needed for scheduled jobs), EMAIL_FROM (needed for every email)';
    expect(sendErrorAlert).toHaveBeenCalledExactlyOnceWith(
      title,
      new Error(message),
    );
    expect(console.error).toHaveBeenCalledExactlyOnceWith(title, message);
  });
});

test('an error that no page handles sends an alert with its route', async () => {
  const error = new Error('Database is down');

  await onRequestError(
    error,
    { path: '/es/tienda?token=secret', method: 'GET', headers: {} },
    {
      routerKind: 'App Router',
      routePath: '/[locale]/store',
      routeType: 'render',
      revalidateReason: undefined,
    },
  );

  expect(sendErrorAlert).toHaveBeenCalledExactlyOnceWith(
    'Unhandled error in /[locale]/store',
    error,
  );
});
