import { initBotId } from 'botid/client/core';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { startBotCheck } from './browser';

vi.mock('botid/client/core', () => ({ initBotId: vi.fn() }));

const PAYMENT_PATH = '/api/stripe/create-payment-intent';
const payment = { method: 'POST', body: '{}' };
const sendWithoutProof = vi.fn<typeof fetch>();
const sendWithProof = vi.fn<typeof fetch>();

describe('startBotCheck', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('window', { fetch: sendWithoutProof });
    vi.mocked(initBotId).mockImplementation(() => {
      window.fetch = sendWithProof;
    });
    startBotCheck();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('protects sign-up, password resets and payments with the free check', () => {
    const free = { method: 'POST', advancedOptions: { checkLevel: 'basic' } };

    expect(initBotId).toHaveBeenCalledExactlyOnceWith({
      protect: [
        { path: '/api/auth/sign-up/email', ...free },
        { path: '/api/auth/email-otp/request-password-reset', ...free },
        { path: PAYMENT_PATH, ...free },
        { path: '/api/paypal/create-order', ...free },
      ],
    });
  });

  test('sends the request once when the proof is ready', async () => {
    const answer = new Response();
    sendWithProof.mockResolvedValue(answer);

    await expect(window.fetch(PAYMENT_PATH, payment)).resolves.toBe(answer);
    expect(sendWithProof).toHaveBeenCalledExactlyOnceWith(
      PAYMENT_PATH,
      payment,
    );
    expect(sendWithoutProof).not.toHaveBeenCalled();
  });

  test('sends the request without the proof when its script does not load', async () => {
    const answer = new Response();
    sendWithProof.mockRejectedValue(new Event('error'));
    sendWithoutProof.mockResolvedValue(answer);

    await expect(window.fetch(PAYMENT_PATH, payment)).resolves.toBe(answer);
    expect(sendWithoutProof).toHaveBeenCalledExactlyOnceWith(
      PAYMENT_PATH,
      payment,
    );
  });

  test('never repeats a payment that may have reached the server', async () => {
    const connectionError = new TypeError('Failed to fetch');
    sendWithProof.mockRejectedValue(connectionError);

    await expect(window.fetch(PAYMENT_PATH, payment)).rejects.toBe(
      connectionError,
    );
    expect(sendWithoutProof).not.toHaveBeenCalled();
  });
});
