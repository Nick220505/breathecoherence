import { describe, expect, test } from 'vitest';

import { refundActionSchema, stripeRefundMetadataSchema } from './validators';

describe('refundActionSchema', () => {
  test.each(['RETRY', 'MARK_AS_REFUNDED'])('accepts %s', (action) => {
    expect(refundActionSchema.parse({ action })).toEqual({ action });
  });

  test.each(['CANCEL', 'retry', '', undefined])('rejects %s', (action) => {
    expect(refundActionSchema.safeParse({ action }).success).toBe(false);
  });
});

describe('stripeRefundMetadataSchema', () => {
  test('turns the attempt into a number, because Stripe stores texts', () => {
    expect(
      stripeRefundMetadataSchema.parse({ refundId: 'refund-1', attempt: '2' }),
    ).toEqual({ refundId: 'refund-1', attempt: 2 });
  });

  test.each([
    {},
    { refundId: '', attempt: '1' },
    { refundId: 'refund-1' },
    { refundId: 'refund-1', attempt: '0' },
    { refundId: 'refund-1', attempt: '1.5' },
    { refundId: 'refund-1', attempt: 'first' },
  ])('rejects the details %o of a refund made elsewhere', (metadata) => {
    expect(stripeRefundMetadataSchema.safeParse(metadata).success).toBe(false);
  });
});
