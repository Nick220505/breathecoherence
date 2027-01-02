import Stripe from 'stripe';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { reportError } from '@/lib/error-alerts';

import { TaxAddressNotFoundError, TaxCalculationFailedError } from './errors';
import { taxService } from './service';

const { mockCreate, mockListLineItems } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockListLineItems: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/error-alerts');
vi.mock('@/lib/stripe', () => ({
  stripe: {
    tax: {
      calculations: { create: mockCreate, listLineItems: mockListLineItems },
    },
  },
}));

const items = [
  { priceCents: 2_200, quantity: 1 },
  { priceCents: 1_000, quantity: 2 },
];
const miami = {
  address: '1 Test Street',
  city: 'Miami',
  state: 'FL',
  zipCode: '33101',
};

const buildTax = (
  level: string,
  name: string,
  amount: number,
  reason = 'standard_rated',
) => ({
  amount,
  jurisdiction: { level, display_name: name },
  taxability_reason: reason,
});

const calculateDelivery = (state = 'FL') =>
  taxService.calculate({
    items,
    isStorePickup: false,
    shippingAddress: { ...miami, state },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockCreate.mockResolvedValue({ id: 'taxcalc_1', tax_amount_exclusive: 294 });
  mockListLineItems.mockResolvedValue({
    data: [
      {
        reference: '1',
        amount_tax: 140,
        tax_breakdown: [
          buildTax('state', 'Florida', 120),
          buildTax('county', 'Miami-Dade', 20),
        ],
      },
      {
        reference: '0',
        amount_tax: 154,
        tax_breakdown: [
          buildTax('state', 'Florida', 132),
          buildTax('county', 'Miami-Dade', 22),
        ],
      },
    ],
  });
});

describe('taxService.calculate', () => {
  test('asks Stripe for the tax of the county of delivery', async () => {
    const tax = await calculateDelivery();

    expect(tax).toEqual({
      stateTaxCents: 252,
      countyTaxCents: 42,
      taxCounty: 'Miami-Dade',
      itemTaxCents: [154, 140],
    });
    expect(mockCreate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        currency: 'usd',
        customer_details: {
          address: {
            line1: '1 Test Street',
            city: 'Miami',
            state: 'FL',
            postal_code: '33101',
            country: 'US',
          },
          address_source: 'shipping',
        },
        line_items: [
          expect.objectContaining({
            amount: 2_200,
            quantity: 1,
            reference: '0',
            tax_behavior: 'exclusive',
          }),
          expect.objectContaining({
            amount: 2_000,
            quantity: 2,
            reference: '1',
            tax_behavior: 'exclusive',
          }),
        ],
      }),
      expect.anything(),
    );
  });

  test('accepts a county without its own tax', async () => {
    mockCreate.mockResolvedValue({
      id: 'taxcalc_1',
      tax_amount_exclusive: 252,
    });
    mockListLineItems.mockResolvedValue({
      data: [
        {
          reference: '0',
          amount_tax: 132,
          tax_breakdown: [buildTax('state', 'Florida', 132)],
        },
        {
          reference: '1',
          amount_tax: 120,
          tax_breakdown: [buildTax('state', 'Florida', 120)],
        },
      ],
    });

    await expect(calculateDelivery()).resolves.toMatchObject({
      stateTaxCents: 252,
      countyTaxCents: 0,
      taxCounty: null,
    });
  });

  test('charges nothing to other states without asking Stripe', async () => {
    await expect(calculateDelivery('TX')).resolves.toEqual({
      stateTaxCents: 0,
      countyTaxCents: 0,
      taxCounty: null,
      itemTaxCents: [0, 0],
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('charges the tax of the store on collected orders without asking Stripe', async () => {
    const tax = await taxService.calculate({
      items: [
        { priceCents: 333, quantity: 1 },
        { priceCents: 333, quantity: 1 },
        { priceCents: 333, quantity: 1 },
      ],
      isStorePickup: true,
      shippingAddress: { ...miami, state: 'TX' },
    });

    expect(tax).toEqual({
      stateTaxCents: 60,
      countyTaxCents: 15,
      taxCounty: 'Osceola',
      itemTaxCents: [25, 25, 25],
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('tells apart an address that Stripe cannot find', async () => {
    mockCreate.mockRejectedValue(
      new Stripe.errors.StripeInvalidRequestError({
        type: 'invalid_request_error',
        code: 'customer_tax_location_invalid',
      }),
    );

    await expect(calculateDelivery()).rejects.toThrow(TaxAddressNotFoundError);
    expect(reportError).not.toHaveBeenCalled();
  });

  test.each([
    {
      reason: 'Stripe does not answer',
      prepare: () =>
        mockCreate.mockRejectedValue(
          new Stripe.errors.StripeConnectionError({ type: 'api_error' }),
        ),
    },
    {
      reason: 'Florida is not registered in Stripe',
      prepare: () =>
        mockListLineItems.mockResolvedValue({
          data: [
            {
              reference: '0',
              amount_tax: 0,
              tax_breakdown: [
                buildTax('state', 'Florida', 0, 'not_collecting'),
              ],
            },
          ],
        }),
    },
    {
      reason: 'Stripe explains no tax',
      prepare: () =>
        mockListLineItems.mockResolvedValue({
          data: [{ reference: '0', amount_tax: 0, tax_breakdown: null }],
        }),
    },
    {
      reason: 'a product is missing',
      prepare: () =>
        mockListLineItems.mockResolvedValue({
          data: [
            {
              reference: '0',
              amount_tax: 132,
              tax_breakdown: [buildTax('state', 'Florida', 132)],
            },
          ],
        }),
    },
    {
      reason: 'the calculation has no id',
      prepare: () => mockCreate.mockResolvedValue({ id: null }),
    },
  ])('never guesses the tax when $reason', async ({ prepare }) => {
    prepare();

    await expect(calculateDelivery()).rejects.toThrow(
      TaxCalculationFailedError,
    );
    expect(reportError).toHaveBeenCalledOnce();
  });
});
