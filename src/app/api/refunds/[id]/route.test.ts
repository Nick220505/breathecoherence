import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
} from '@/features/refunds/errors';
import { refundService } from '@/features/refunds/service';

import { PATCH } from './route';

vi.mock('@/features/refunds/service', () => ({
  refundService: { applyAction: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const sendAction = async (action: string) => {
  const answers: { status: number; body: unknown }[] = [];
  await testApiHandler({
    appHandler: { PATCH },
    params: { id: 'refund-1' },
    test: async ({ fetch }) => {
      const response = await fetch({
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      answers.push({ status: response.status, body: await response.json() });
    },
  });
  return answers[0];
};

describe('Refund API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
      session: { createdAt: new Date() },
    });
    vi.mocked(refundService.applyAction).mockResolvedValue({
      id: 'refund-1',
      orderId: 'order-1',
      amountCents: 2650,
      status: 'SUCCEEDED',
      failureReason: null,
      createdAt: new Date('2026-01-03T00:00:00Z'),
      provider: 'STRIPE',
      isSent: true,
    });
  });

  test('lets an employee send a refund again', async () => {
    const { status, body } = await sendAction('RETRY');

    expect(status).toBe(200);
    expect(body).toMatchObject({ id: 'refund-1', status: 'SUCCEEDED' });
    expect(refundService.applyAction).toHaveBeenCalledWith(
      'refund-1',
      { action: 'RETRY' },
      'employee-1',
    );
  });

  test('needs a recent password', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
      session: { createdAt: new Date(Date.now() - 16 * 60 * 1_000) },
    });

    const { status, body } = await sendAction('RETRY');

    expect(status).toBe(403);
    expect(body).toMatchObject({
      errorCode: 'PasswordConfirmationRequiredError',
    });
    expect(refundService.applyAction).not.toHaveBeenCalled();
  });

  test.each([
    { person: 'a visitor', session: null, status: 401 },
    {
      person: 'a customer',
      session: { user: { id: 'user-1', role: 'USER' } },
      status: 403,
    },
    {
      person: 'a therapist',
      session: { user: { id: 'therapist-1', role: 'THERAPIST' } },
      status: 403,
    },
  ])('does not let $person touch a refund', async ({ session, status }) => {
    mockGetSession.mockResolvedValue(session);

    const answer = await sendAction('RETRY');

    expect(answer.status).toBe(status);
    expect(refundService.applyAction).not.toHaveBeenCalled();
  });

  test('refuses an unknown action', async () => {
    const { status } = await sendAction('DELETE');

    expect(status).toBe(400);
    expect(refundService.applyAction).not.toHaveBeenCalled();
  });

  test.each([
    { error: new RefundNotFoundError(), status: 404 },
    { error: new RefundActionNotAllowedError(), status: 409 },
  ])('answers $status for $error.name', async ({ error, status }) => {
    vi.mocked(refundService.applyAction).mockRejectedValue(error);

    const answer = await sendAction('MARK_AS_REFUNDED');

    expect(answer).toMatchObject({ status, body: { errorCode: error.name } });
  });

  test('hides an unexpected error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(refundService.applyAction).mockRejectedValue(
      new Error('connection details'),
    );

    await expect(sendAction('RETRY')).resolves.toEqual({
      status: 500,
      body: { error: 'Failed to finish the refund' },
    });
  });
});
