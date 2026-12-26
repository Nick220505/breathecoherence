import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { isRepeatedEmail, sendEmail } from './email';

const { send, createResend } = vi.hoisted(() => ({
  send: vi.fn(),
  createResend: vi.fn(),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = { send };

    constructor(apiKey: string) {
      createResend(apiKey);
    }
  },
}));

const email = { to: 'ana@example.com', subject: 'Hello', text: 'Welcome' };

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('EMAIL_FROM', 'store@example.com');
  send.mockResolvedValue({ data: { id: 'email-1' }, error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('sendEmail', () => {
  test('sends the email in the name of the store', async () => {
    expect(await sendEmail(email)).toEqual({ id: 'email-1' });

    expect(createResend).toHaveBeenCalledExactlyOnceWith('test-key');
    expect(send).toHaveBeenCalledExactlyOnceWith(
      {
        from: 'Breathe Coherence <store@example.com>',
        to: ['ana@example.com'],
        subject: 'Hello',
        text: 'Welcome',
      },
      { idempotencyKey: undefined },
    );
  });

  test('accepts several people and a key that avoids a repeated email', async () => {
    await sendEmail({
      ...email,
      to: ['ana@example.com', 'luis@example.com'],
      idempotencyKey: 'order-1',
    });

    expect(send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: ['ana@example.com', 'luis@example.com'] }),
      { idempotencyKey: 'order-1' },
    );
  });

  test.each(['RESEND_API_KEY', 'EMAIL_FROM'])(
    'sends nothing without %s',
    async (variable) => {
      vi.stubEnv(variable, '');

      await expect(sendEmail(email)).rejects.toThrow(
        `Missing ${variable} environment variable`,
      );
      expect(send).not.toHaveBeenCalled();
    },
  );

  test('fails with the reason that the email service gives', async () => {
    const error = { name: 'validation_error', message: 'Invalid address' };
    send.mockResolvedValue({ data: null, error });

    await expect(sendEmail(email)).rejects.toMatchObject({
      message: 'Failed to send email: Invalid address',
      cause: error,
    });
  });
});

describe('isRepeatedEmail', () => {
  test.each(['invalid_idempotent_request', 'concurrent_idempotent_requests'])(
    'recognizes %s as an email that was already sent',
    async (name) => {
      send.mockResolvedValue({ data: null, error: { name, message: 'Sent' } });

      const error: unknown = await sendEmail(email).catch(
        (sendError: unknown) => sendError,
      );

      expect(isRepeatedEmail(error)).toBe(true);
    },
  );

  test.each([
    ['another error', new Error('Failed', { cause: { name: 'rate_limit' } })],
    ['an error without a cause', new Error('Failed')],
    ['an error whose cause is empty', new Error('Failed', { cause: null })],
    ['an error whose cause is a text', new Error('Failed', { cause: 'name' })],
    ['a cause without a name', new Error('Failed', { cause: {} })],
    [
      'a cause with a numeric name',
      new Error('Failed', { cause: { name: 1 } }),
    ],
    ['something that is not an error', 'invalid_idempotent_request'],
  ])('does not confuse it with %s', (_, error) => {
    expect(isRepeatedEmail(error)).toBe(false);
  });
});
