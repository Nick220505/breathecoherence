import { describe, expect, test } from 'vitest';

import { PayPalApiError } from './errors';

describe('PayPalApiError', () => {
  test.each([400, 403, 404, 422])('a status %i is a rejection', (status) => {
    expect(new PayPalApiError('Failed', { status }).isRejection).toBe(true);
  });

  test.each([undefined, 401, 409, 429, 500, 503])(
    'a status %s may still work later',
    (status) => {
      expect(new PayPalApiError('Failed', { status }).isRejection).toBe(false);
    },
  );

  test.each([
    'CARD_EXPIRED',
    'INSTRUMENT_DECLINED',
    'PAYER_CANNOT_PAY',
    'REDIRECT_PAYER_FOR_ALTERNATE_FUNDING',
    'TRANSACTION_REFUSED',
  ])('%s means that the payment was declined', (issue) => {
    const error = new PayPalApiError('Failed', { status: 422, issue });

    expect(error).toMatchObject({ isRejection: true, isDecline: true });
  });

  test.each([
    { status: 422, issue: 'ORDER_NOT_APPROVED' },
    { status: 422, issue: undefined },
    { status: 500, issue: 'INSTRUMENT_DECLINED' },
  ])('$issue with a status $status is not a decline', (details) => {
    expect(new PayPalApiError('Failed', details).isDecline).toBe(false);
  });

  test('gives the reason of PayPal, or its own message without one', () => {
    expect(
      new PayPalApiError('Refund failed', { reason: 'Already refunded' }),
    ).toMatchObject({
      name: 'PayPalApiError',
      message: 'Refund failed',
      reason: 'Already refunded',
    });
    expect(new PayPalApiError('Refund failed').reason).toBe('Refund failed');
  });
});
