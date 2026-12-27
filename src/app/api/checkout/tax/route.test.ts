import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { checkoutService } from '@/features/checkout/service';
import {
  InsufficientStockError,
  ProductBaseRequiredError,
  ProductNotFoundError,
} from '@/features/products/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  TaxAddressNotFoundError,
  TaxCalculationFailedError,
} from '@/features/taxes/errors';

import { POST } from './route';

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/lib/error-alerts');
vi.mock('@/features/checkout/service', () => ({
  checkoutService: { getTaxQuote: vi.fn() },
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const quoteRequest = {
  items: [{ id: 'product-1', quantity: 1 }],
  shippingAddress: {
    address: '1 Test Street',
    city: 'Miami',
    state: 'FL',
    postalCode: '33101',
  },
};

const requestQuote = async (body: object) => {
  let answer = { status: 0, body: {} };
  await testApiHandler({
    appHandler: { POST },
    test: async ({ fetch }) => {
      const response = await fetch({
        method: 'POST',
        body: JSON.stringify(body),
      });
      answer = { status: response.status, body: await response.json() };
    },
  });
  return answer;
};

describe('Checkout tax API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });
    vi.mocked(checkoutService.getTaxQuote).mockResolvedValue({ taxCents: 154 });
  });

  test('answers the tax of the delivery', async () => {
    await expect(requestQuote(quoteRequest)).resolves.toEqual({
      status: 200,
      body: { taxCents: 154 },
    });
    expect(checkoutService.getTaxQuote).toHaveBeenCalledWith(
      'user-1',
      quoteRequest,
    );
  });

  test('needs a session, because every calculation costs money', async () => {
    mockGetSession.mockResolvedValue(null);

    await expect(requestQuote(quoteRequest)).resolves.toMatchObject({
      status: 401,
    });
    expect(checkoutService.getTaxQuote).not.toHaveBeenCalled();
  });

  test('needs a complete address', async () => {
    await expect(
      requestQuote({
        ...quoteRequest,
        shippingAddress: { ...quoteRequest.shippingAddress, postalCode: '1' },
      }),
    ).resolves.toMatchObject({ status: 400 });
    expect(checkoutService.getTaxQuote).not.toHaveBeenCalled();
  });

  test.each([
    { error: new ProductNotFoundError(), status: 404 },
    { error: new ProductBaseRequiredError(), status: 400 },
    { error: new TaxAddressNotFoundError(), status: 400 },
    { error: new InsufficientStockError(), status: 409 },
    { error: new TaxCalculationFailedError(), status: 502 },
    { error: new TooManyRequestsError(), status: 429 },
  ])('answers $status to $error.name', async ({ error, status }) => {
    vi.mocked(checkoutService.getTaxQuote).mockRejectedValue(error);

    await expect(requestQuote(quoteRequest)).resolves.toEqual({
      status,
      body: { error: error.message, errorCode: error.name },
    });
  });

  test('answers 500 to an unknown error', async () => {
    vi.mocked(checkoutService.getTaxQuote).mockRejectedValue(new Error('x'));

    await expect(requestQuote(quoteRequest)).resolves.toEqual({
      status: 500,
      body: { error: 'Failed to calculate the sales tax' },
    });
  });
});
