import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { TaxAddress, TaxQuoteRequest } from '@/features/orders/validators';

import { useDeliveryTax } from './use-delivery-tax';

const TYPING_PAUSE_MS = 700;

const mockFetch = vi.fn<typeof fetch>();

const miami: TaxAddress = {
  address: '1 Test Street',
  city: 'Miami',
  state: 'FL',
  postalCode: '33101',
};
const tampa: TaxAddress = { ...miami, city: 'Tampa', postalCode: '33601' };
const items: TaxQuoteRequest['items'] = [{ id: 'cube', quantity: 1 }];

const defaultProps = {
  items,
  subtotalCents: 2_000,
  shippingAddress: miami,
  isEnabled: true,
};

const renderTax = (props: Partial<typeof defaultProps> = {}) =>
  renderHook(useDeliveryTax, { initialProps: { ...defaultProps, ...props } });

const wait = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', mockFetch);
  mockFetch.mockImplementation(async () => Response.json({ taxCents: 140 }));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useDeliveryTax', () => {
  test('calculates the tax once the customer stops typing', async () => {
    const { result } = renderTax();

    await wait(TYPING_PAUSE_MS - 1);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      taxCents: null,
      isCalculating: true,
    });

    await wait(1);
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/checkout/tax',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ items, shippingAddress: miami }),
      }),
    );
    expect(result.current).toMatchObject({
      taxCents: 140,
      failure: null,
      isCalculating: false,
    });
  });

  test.each([
    { reason: 'it is turned off', props: { isEnabled: false } },
    { reason: 'the cart is empty', props: { items: [] } },
    {
      reason: 'the ZIP code is incomplete',
      props: { shippingAddress: { ...miami, postalCode: '331' } },
    },
  ])('calculates nothing when $reason', async ({ props }) => {
    const { result } = renderTax(props);

    await wait(TYPING_PAUSE_MS);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      taxCents: null,
      failure: null,
      isCalculating: false,
    });
  });

  test('asks once for an address that changes while it is typed', async () => {
    const { rerender } = renderTax();
    await wait(TYPING_PAUSE_MS - 1);

    rerender({ ...defaultProps, shippingAddress: tampa });
    await wait(TYPING_PAUSE_MS);

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/checkout/tax',
      expect.objectContaining({
        body: JSON.stringify({ items, shippingAddress: tampa }),
      }),
    );
  });

  test('hides the tax of the earlier address while it calculates the new one', async () => {
    const { result, rerender } = renderTax();
    await wait(TYPING_PAUSE_MS);

    rerender({ ...defaultProps, shippingAddress: tampa });

    expect(result.current).toMatchObject({
      taxCents: null,
      isCalculating: true,
    });
  });

  test('calculates again when the price of the same products changes', async () => {
    const { result, rerender } = renderTax();
    await wait(TYPING_PAUSE_MS);
    mockFetch.mockResolvedValueOnce(Response.json({ taxCents: 210 }));

    rerender({ ...defaultProps, subtotalCents: 3_000 });
    await wait(TYPING_PAUSE_MS);

    expect(result.current.taxCents).toBe(210);
  });

  test.each([
    {
      name: 'answer',
      settle: ({ resolve }: PromiseWithResolvers<Response>) =>
        resolve(Response.json({ taxCents: 999 })),
    },
    {
      name: 'rejection',
      settle: ({ resolve }: PromiseWithResolvers<Response>) =>
        resolve(Response.json({ error: 'Rejected' }, { status: 400 })),
    },
    {
      name: 'connection error',
      settle: ({ reject }: PromiseWithResolvers<Response>) =>
        reject(new Error('Aborted')),
    },
  ])('ignores the late $name about an earlier address', async ({ settle }) => {
    const lateRequest = Promise.withResolvers<Response>();
    mockFetch.mockReturnValueOnce(lateRequest.promise);
    const { result, rerender } = renderTax();
    await wait(TYPING_PAUSE_MS);

    rerender({ ...defaultProps, shippingAddress: tampa });
    expect(mockFetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await wait(TYPING_PAUSE_MS);
    await act(async () => settle(lateRequest));

    expect(result.current).toMatchObject({ taxCents: 140, failure: null });
    expect(console.error).not.toHaveBeenCalled();
  });

  test.each([
    { status: 400, isSignInRequired: false },
    { status: 401, isSignInRequired: true },
  ])(
    'tells why the tax is unknown after an error $status',
    async ({ status, isSignInRequired }) => {
      mockFetch.mockResolvedValue(
        Response.json(
          { error: 'Rejected', errorCode: 'TaxAddressNotFoundError' },
          { status },
        ),
      );
      const { result } = renderTax();

      await wait(TYPING_PAUSE_MS);

      expect(result.current).toMatchObject({
        taxCents: null,
        isCalculating: false,
        failure: {
          step: 'tax',
          isSignInRequired,
          errorCode: 'TaxAddressNotFoundError',
        },
      });
    },
  );

  test('can be tried again after a connection error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Offline'));
    const { result } = renderTax();
    await wait(TYPING_PAUSE_MS);
    expect(result.current.failure).toEqual({ step: 'tax' });

    act(() => result.current.retry());
    expect(result.current).toMatchObject({
      failure: null,
      isCalculating: true,
    });

    await wait(TYPING_PAUSE_MS);
    expect(result.current.taxCents).toBe(140);
  });
});
