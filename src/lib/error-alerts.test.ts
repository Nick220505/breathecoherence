import { format } from 'node:util';

import { after } from 'next/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { sendEmail } from './email';
import { reportError, sendErrorAlert } from './error-alerts';

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('./email', async (importActual) => ({
  ...(await importActual<typeof import('./email')>()),
  sendEmail: vi.fn(),
}));

const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
const getSentText = () => vi.mocked(sendEmail).mock.calls[0][0].text ?? '';

beforeEach(() => {
  vi.stubEnv('ALERT_EMAIL', 'owner@example.com');
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('sendErrorAlert', () => {
  test('emails what failed, why and where', async () => {
    const cause = new Error('Your project exceeded the data transfer quota');
    await sendErrorAlert('What failed:', new Error('Failed query', { cause }));

    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: 'owner@example.com',
        subject: '[production] What failed',
        idempotencyKey: expect.stringMatching(
          /^error-alert\/\d{4}-\d{2}-\d{2}\/production\/Error\/What%20failed$/,
        ),
      }),
    );
    expect(getSentText()).toContain('Error: Failed query');
    expect(getSentText()).toContain('exceeded the data transfer quota');
    expect(getSentText()).toContain('Environment: production');
  });

  test('leaves out addresses and the values of a failed query', async () => {
    await sendErrorAlert(
      'Personal data',
      new Error(
        'Failed query for ana@example.com: insert into users\nparams: Ana,1 Main Street',
      ),
    );

    expect(getSentText()).toContain('[email]: insert into users');
    expect(getSentText()).not.toMatch(/ana@example\.com|Main Street/);
  });

  test('sends the same error once a day', async () => {
    vi.useFakeTimers({ now: new Date('2030-01-01T10:00:00Z') });
    await sendErrorAlert('Repeated', new Error('first'));
    await sendErrorAlert('Repeated', new Error('second'));
    expect(sendEmail).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date('2030-01-02T10:00:00Z'));
    await sendErrorAlert('Repeated', new Error('third'));
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  test('stays quiet when another instance already sent the alert', async () => {
    vi.mocked(sendEmail).mockRejectedValueOnce(
      new Error('Failed to send email', {
        cause: { name: 'invalid_idempotent_request' },
      }),
    );
    await sendErrorAlert('Sent elsewhere');
    await sendErrorAlert('Sent elsewhere');

    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test('never throws, and tries again after a failed email', async () => {
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'));
    await sendErrorAlert('Not delivered');
    await sendErrorAlert('Not delivered');

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test('does not hold the server when the email service hangs', async () => {
    vi.mocked(sendEmail).mockReturnValueOnce(new Promise(() => {}));
    const startedAt = performance.now();
    await sendErrorAlert('Slow service');

    expect(performance.now() - startedAt).toBeLessThan(4_000);
  });

  test('does nothing without an address', async () => {
    vi.stubEnv('ALERT_EMAIL', '');
    await sendErrorAlert('Nobody to tell');

    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('reportError', () => {
  test('logs the error and leaves the email for after the response', () => {
    const error = new Error('broken');
    reportError('Error doing something', error);

    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      '%s',
      'Error doing something',
      error,
    );
    expect(after).toHaveBeenCalledTimes(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('an id from outside cannot change or add a line of the log', () => {
    const error = new Error('broken');
    reportError('Payment %o\r\nOrder paid', error);
    reportError('Payment %o\r\nOrder paid');

    const lines = consoleError.mock.calls.map((values) => format(...values));
    expect(lines).toEqual([
      `Payment %oOrder paid ${format(error)}`,
      'Payment %oOrder paid',
    ]);
  });

  test('never throws, even outside a request', () => {
    vi.mocked(after).mockImplementationOnce(() => {
      throw new Error('`after` was called outside a request scope');
    });

    expect(() => reportError('Error doing something')).not.toThrow();
  });

  test('only logs without an address', () => {
    vi.stubEnv('ALERT_EMAIL', '');
    reportError('Error doing something');

    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      'Error doing something',
    );
    expect(after).not.toHaveBeenCalled();
  });
});
