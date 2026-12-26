import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { OrderReceipt } from '@/features/checkout/types';

import { useOrderReceipt } from './use-order-receipt';

const EMAIL_CHECK_MS = 3_000;

const mockFetch = vi.fn<typeof fetch>();

const paidReceipt: OrderReceipt = {
  orderId: 'order-1',
  status: 'PAID',
  subtotalCents: 2_000,
  taxCents: 140,
  totalCents: 2_140,
  isConfirmationEmailSent: false,
};
const emailedReceipt = { ...paidReceipt, isConfirmationEmailSent: true };

const answerWithPayment = (receipt: OrderReceipt, status = 'succeeded') =>
  mockFetch.mockResolvedValueOnce(
    Response.json({ paymentIntentId: 'pi_1', status, receipt }),
  );

const wait = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

const renderReceipt = async (
  ids: Partial<Parameters<typeof useOrderReceipt>[0]>,
) => {
  const view = renderHook(
    () => useOrderReceipt({ paymentIntentId: null, orderId: null, ...ids }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale="es">{children}</NextIntlClientProvider>
      ),
    },
  );
  await wait(0);
  return view.result;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useOrderReceipt', () => {
  test('has nothing to load without a payment or an order', async () => {
    const result = await renderReceipt({});

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      receipt: null,
      failure: null,
      isLoading: false,
    });
  });

  test('confirms a card payment and shows its receipt', async () => {
    answerWithPayment(emailedReceipt);

    const result = await renderReceipt({ paymentIntentId: 'pi_1' });

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/payments/pi_1/confirm',
      { method: 'POST' },
    );
    expect(result.current).toMatchObject({
      receipt: emailedReceipt,
      paymentStatus: 'succeeded',
      isLoading: false,
      isConfirmationEmailPending: false,
    });
  });

  test('builds the receipt of an order that has no online payment', async () => {
    mockFetch.mockResolvedValue(
      Response.json({
        id: 'order-1',
        status: 'PENDING',
        totalCents: 2_140,
        confirmationEmailSentAt: null,
        items: [{ priceCents: 1_000, quantity: 2 }],
      }),
    );

    const result = await renderReceipt({ orderId: 'order-1' });
    await wait(EMAIL_CHECK_MS);

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/orders/order-1?locale=es',
    );
    expect(result.current.receipt).toEqual({
      ...paidReceipt,
      status: 'PENDING',
    });
    expect(result.current.paymentStatus).toBeUndefined();
  });

  test('tells which error the server answered', async () => {
    mockFetch.mockResolvedValue(
      Response.json(
        { error: 'Rejected', errorCode: 'OrderNotFoundError' },
        { status: 404 },
      ),
    );

    const result = await renderReceipt({ orderId: 'order-1' });

    expect(result.current).toMatchObject({
      receipt: null,
      failure: { errorCode: 'OrderNotFoundError' },
      isLoading: false,
    });
  });

  test('fails without a code when there is no connection', async () => {
    mockFetch.mockRejectedValue(new Error('Offline'));

    const result = await renderReceipt({ paymentIntentId: 'pi_1' });

    expect(result.current).toMatchObject({ failure: {}, isLoading: false });
  });
});

describe('the confirmation email', () => {
  test('is checked once more when it was not sent yet', async () => {
    answerWithPayment(paidReceipt);
    const result = await renderReceipt({ paymentIntentId: 'pi_1' });
    expect(result.current.isConfirmationEmailPending).toBe(true);
    answerWithPayment(emailedReceipt);

    await wait(EMAIL_CHECK_MS - 1);
    expect(mockFetch).toHaveBeenCalledOnce();
    await wait(1);

    expect(mockFetch).toHaveBeenLastCalledWith('/api/payments/pi_1');
    expect(result.current).toMatchObject({
      receipt: emailedReceipt,
      isConfirmationEmailPending: false,
    });
  });

  test('stops being pending when it is still not sent after the check', async () => {
    answerWithPayment(paidReceipt);
    const result = await renderReceipt({ paymentIntentId: 'pi_1' });
    answerWithPayment(paidReceipt);

    await wait(EMAIL_CHECK_MS * 3);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.current.isConfirmationEmailPending).toBe(false);
  });

  test('keeps the receipt when the check fails', async () => {
    answerWithPayment(paidReceipt);
    const result = await renderReceipt({ paymentIntentId: 'pi_1' });
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await wait(EMAIL_CHECK_MS);

    expect(result.current).toMatchObject({
      receipt: paidReceipt,
      failure: null,
      isConfirmationEmailPending: false,
    });
  });

  test.each([
    {
      reason: 'the payment is processing',
      receipt: paidReceipt,
      status: 'processing',
    },
    {
      reason: 'the order is pending',
      receipt: { ...paidReceipt, status: 'PENDING' as const },
      status: 'succeeded',
    },
  ])('is not expected while $reason', async ({ receipt, status }) => {
    answerWithPayment(receipt, status);
    const result = await renderReceipt({ paymentIntentId: 'pi_1' });

    await wait(EMAIL_CHECK_MS);

    expect(result.current.isConfirmationEmailPending).toBe(false);
    expect(mockFetch).toHaveBeenCalledOnce();
  });
});
