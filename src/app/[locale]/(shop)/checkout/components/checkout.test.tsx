import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { UseFormReturn } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { CheckoutTotals } from '@/features/checkout/types';
import type { Checkout as CheckoutForm } from '@/features/orders/validators';

import { Checkout } from './checkout';

interface MockStripePaymentFormProps {
  isTotalReady: boolean;
  error: string | null;
  onPreparePayment: () => Promise<string | null>;
}

const {
  cartState,
  mockCompleteCheckout,
  mockFetch,
  mockPaidSecret,
  mockPush,
  mockRefreshCart,
  mockUseSession,
  translate,
} = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  const errorCodes = [
    'CheckoutTotalChangedError',
    'InsufficientStockError',
    'OrderAlreadyProcessedError',
    'TaxAddressNotFoundError',
  ];

  return {
    cartState: { cart: [{}], isCartReady: true, total: 0 },
    mockFetch: vi.fn(),
    mockPaidSecret: vi.fn(),
    mockPush: vi.fn(),
    mockCompleteCheckout: vi.fn(),
    mockRefreshCart: vi.fn(),
    mockUseSession: vi.fn(),
    translate: Object.assign((key: string) => key, {
      has: (key: string) => errorCodes.includes(key),
    }),
  };
});

vi.mock('next-intl', () => ({
  hasLocale: () => true,
  useLocale: () => 'es',
  useTranslations: () => translate,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({
    ...cartState,
    cartChanges: [],
    completeCheckout: mockCompleteCheckout,
    refreshCart: mockRefreshCart,
  }),
}));

vi.mock('@/components/cart-changes-notice', () => ({
  CartChangesNotice: ({ onDismiss }: { onDismiss: () => void }) => (
    <button onClick={onDismiss}>accept changes</button>
  ),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));

vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('./checkout-order-summary', () => ({
  CheckoutOrderSummary: ({ totals }: { totals: CheckoutTotals }) => (
    <p>tax: {totals.taxCents ?? 'pending'}</p>
  ),
}));

vi.mock('./paypal-payment-button', () => ({
  PayPalPaymentButton: () => null,
}));

vi.mock('./stripe-payment-form', () => ({
  StripePaymentForm: ({
    isTotalReady,
    error,
    onPreparePayment,
  }: MockStripePaymentFormProps) => (
    <>
      <button
        disabled={!isTotalReady}
        onClick={async () => mockPaidSecret(await onPreparePayment())}
      >
        pay with card
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  ),
}));

vi.mock('./shipping-form-fields', () => ({
  ShippingFormFields: ({ form }: { form: UseFormReturn<CheckoutForm> }) => (
    <>
      <button
        type="button"
        onClick={() =>
          form.reset({
            name: 'Test Buyer',
            email: 'buyer@example.com',
            address: '123 Main St',
            city: 'Austin',
            state: 'TX',
            postalCode: '78701',
            orderNotes: 'Ring twice',
          })
        }
      >
        fill form
      </button>
      <button type="button" onClick={() => form.setValue('state', 'FL')}>
        move to Florida
      </button>
    </>
  ),
}));

const setCartQuantity = (quantity: number) => {
  cartState.cart = [{ id: 'cube', name: 'Cube', priceCents: 1999, quantity }];
  cartState.total = 1999 * quantity;
};

const failWith = (status: number, body: object) =>
  mockFetch.mockResolvedValueOnce(Response.json(body, { status }));

const quoteTax = (taxCents: number) =>
  mockFetch.mockResolvedValueOnce(Response.json({ taxCents }));

const findTax = (tax: string) =>
  screen.findByText(`tax: ${tax}`, undefined, { timeout: 3_000 });

const succeedWith = (clientSecret: string) =>
  mockFetch.mockResolvedValueOnce(
    Response.json({ clientSecret, orderId: `order-${clientSecret}` }),
  );

const payWithCard = () =>
  act(async () => fireEvent.click(screen.getByText('pay with card')));

const renderFilledCheckout = () => {
  const view = render(<Checkout />);
  fireEvent.click(screen.getByText('fill form'));
  return view;
};

beforeEach(() => {
  setCartQuantity(1);
  mockFetch.mockReset();
  mockPaidSecret.mockReset();
  mockPush.mockReset();
  mockCompleteCheckout.mockReset();
  mockRefreshCart.mockReset();
  mockUseSession.mockReturnValue({
    data: { user: { id: 'user-1' } },
    isPending: false,
  });
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Checkout cart', () => {
  test('does not say that the cart is empty before it is loaded', () => {
    cartState.cart = [];
    cartState.isCartReady = false;
    const { rerender } = render(<Checkout />);

    expect(screen.getByText('title')).toBeInTheDocument();
    expect(screen.queryByText('emptyCart')).not.toBeInTheDocument();

    cartState.isCartReady = true;
    rerender(<Checkout />);
    expect(screen.getByText('emptyCart')).toBeInTheDocument();
  });
});

describe('Checkout start', () => {
  test('refreshes the prices when it opens', () => {
    render(<Checkout />);

    expect(mockRefreshCart).toHaveBeenCalledExactlyOnceWith('es');
    expect(
      screen.queryByRole('link', { name: 'signIn' }),
    ).not.toBeInTheDocument();
  });

  test('tells visitors at the top that they need to sign in', () => {
    mockUseSession.mockReturnValue({ data: null, isPending: false });
    render(<Checkout />);

    expect(screen.getByRole('alert')).toHaveTextContent('description');
    expect(screen.getByRole('link', { name: 'signIn' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByRole('link', { name: 'createAccount' })).toHaveAttribute(
      'href',
      '/register',
    );
  });
});

describe('Checkout tax', () => {
  test('follows the state and the way the order is received', async () => {
    render(<Checkout />);
    expect(screen.getByText('tax: pending')).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: 'physicalPayment' }));
    expect(screen.getByText('tax: 150')).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: 'cardPayment' }));
    fireEvent.click(screen.getByText('fill form'));
    expect(screen.getByText('tax: 0')).toBeVisible();

    quoteTax(140);
    fireEvent.click(screen.getByText('move to Florida'));
    expect(screen.getByText('tax: pending')).toBeVisible();
    expect(screen.getByText('pay with card')).toBeDisabled();

    expect(await findTax('140')).toBeVisible();
    expect(screen.getByText('pay with card')).toBeEnabled();
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/checkout/tax',
      expect.objectContaining({
        body: JSON.stringify({
          items: [{ id: 'cube', quantity: 1 }],
          shippingAddress: {
            address: '123 Main St',
            city: 'Austin',
            state: 'FL',
            postalCode: '78701',
          },
        }),
      }),
    );
  });

  test('does not pay without the tax and lets the customer try again', async () => {
    renderFilledCheckout();
    failWith(502, { error: 'x', errorCode: 'TaxCalculationFailedError' });
    fireEvent.click(screen.getByText('move to Florida'));

    const retry = await screen.findByRole(
      'button',
      { name: 'retryTax' },
      { timeout: 3_000 },
    );
    expect(screen.getByRole('alert')).toHaveTextContent('taxError');
    expect(screen.getByText('pay with card')).toBeDisabled();

    quoteTax(140);
    fireEvent.click(retry);
    expect(await findTax('140')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('pay with card')).toBeEnabled();
  });

  test.each([
    {
      reason: 'the address does not exist',
      prepare: () =>
        failWith(400, { error: 'x', errorCode: 'TaxAddressNotFoundError' }),
      message: 'TaxAddressNotFoundError',
    },
    {
      reason: 'the session ended',
      prepare: () => failWith(401, { error: 'x' }),
      message: 'signInRequired',
    },
    {
      reason: 'the network fails',
      prepare: () => mockFetch.mockRejectedValueOnce(new Error('offline')),
      message: 'taxError',
    },
  ])('explains that $reason', async ({ prepare, message }) => {
    renderFilledCheckout();
    prepare();
    fireEvent.click(screen.getByText('move to Florida'));

    expect(
      await screen.findByText(message, undefined, { timeout: 3_000 }),
    ).toBeVisible();
  });

  test('does not ask for the tax of a visitor who has to sign in', async () => {
    mockUseSession.mockReturnValue({ data: null, isPending: false });
    renderFilledCheckout();
    fireEvent.click(screen.getByText('move to Florida'));

    expect(screen.getByText('tax: pending')).toBeVisible();
    expect(screen.getByText('pay with card')).toBeEnabled();
  });

  test('waits for the tax while the session is loading', async () => {
    mockUseSession.mockReturnValue({ data: null, isPending: true });
    renderFilledCheckout();
    quoteTax(140);
    fireEvent.click(screen.getByText('move to Florida'));
    expect(screen.getByText('pay with card')).toBeDisabled();

    expect(await findTax('140')).toBeVisible();
    expect(screen.getByText('pay with card')).toBeEnabled();
  });

  test('asks for the tax again when the server finds another total', async () => {
    renderFilledCheckout();
    quoteTax(120);
    fireEvent.click(screen.getByText('move to Florida'));
    await findTax('120');

    failWith(409, { error: 'x', errorCode: 'CheckoutTotalChangedError' });
    quoteTax(140);
    await payWithCard();

    expect(await findTax('140')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'CheckoutTotalChangedError',
    );
  });
});

describe('Checkout card payment', () => {
  test('creates nothing until the customer pays', async () => {
    renderFilledCheckout();
    await act(async () => undefined);

    expect(screen.getByText('pay with card')).toBeVisible();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('creates the order with the details, notes and total on the screen', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();

    await payWithCard();

    expect(mockPaidSecret).toHaveBeenCalledExactlyOnceWith('secret_1');
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/stripe/create-payment-intent?locale=es',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
      totalCents: 1999,
      items: [{ id: 'cube', quantity: 1 }],
      shippingDetails: {
        name: 'Test Buyer',
        email: 'buyer@example.com',
        address: '123 Main St',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        orderNotes: 'Ring twice',
      },
    });
  });

  test('pays the same order again after a declined card, with the latest details', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await payWithCard();

    mockFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await payWithCard();

    expect(mockPaidSecret.mock.calls).toEqual([['secret_1'], ['secret_1']]);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenLastCalledWith(
      '/api/orders/order-secret_1/shipping',
      expect.objectContaining({
        method: 'PUT',
        body: expect.stringContaining('"postalCode":"78701"'),
      }),
    );
  });

  test('keeps the order when the customer looks at another payment method', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await payWithCard();
    fireEvent.click(screen.getByRole('radio', { name: 'paypal' }));
    fireEvent.click(screen.getByRole('radio', { name: 'cardPayment' }));

    mockFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await payWithCard();

    expect(mockPaidSecret).toHaveBeenLastCalledWith('secret_1');
  });

  test('creates another order when the cart changed', async () => {
    succeedWith('secret_1');
    const { rerender } = renderFilledCheckout();
    await payWithCard();

    succeedWith('secret_2');
    setCartQuantity(2);
    rerender(<Checkout />);
    await payWithCard();

    expect(mockPaidSecret).toHaveBeenLastCalledWith('secret_2');
    expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({
      totalCents: 3998,
      items: [{ id: 'cube', quantity: 2 }],
    });
  });

  test('creates another order when the new state changes the tax', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await payWithCard();

    quoteTax(140);
    fireEvent.click(screen.getByText('move to Florida'));
    await findTax('140');
    succeedWith('secret_2');
    await payWithCard();

    expect(mockPaidSecret).toHaveBeenLastCalledWith('secret_2');
    expect(JSON.parse(mockFetch.mock.calls[2][1].body)).toMatchObject({
      totalCents: 2139,
      shippingDetails: { state: 'FL' },
    });
  });

  test('refreshes the cart and keeps saying why the total changed', async () => {
    failWith(409, { error: 'x', errorCode: 'CheckoutTotalChangedError' });
    const { rerender } = renderFilledCheckout();

    await payWithCard();
    setCartQuantity(2);
    rerender(<Checkout />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'CheckoutTotalChangedError',
    );
    expect(mockRefreshCart).toHaveBeenCalledTimes(2);
    expect(mockPaidSecret).toHaveBeenCalledExactlyOnceWith(null);

    fireEvent.click(screen.getByText('accept changes'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test.each([
    {
      status: 409,
      body: { error: 'x', errorCode: 'InsufficientStockError' },
      message: 'InsufficientStockError',
    },
    { status: 401, body: { error: 'x' }, message: 'signInRequired' },
    { status: 500, body: { error: 'x' }, message: 'cardPaymentError' },
  ])(
    'explains why the order was not created ($status)',
    async ({ status, body, message }) => {
      failWith(status, body);
      renderFilledCheckout();

      await payWithCard();

      expect(screen.getByRole('alert')).toHaveTextContent(message);
      expect(mockPaidSecret).toHaveBeenCalledExactlyOnceWith(null);
    },
  );

  test.each([
    {
      status: 409,
      body: { error: 'x', errorCode: 'OrderAlreadyProcessedError' },
      message: 'OrderAlreadyProcessedError',
    },
    { status: 500, body: { error: 'x' }, message: 'deliveryDetailsError' },
  ])(
    'does not pay again when the details cannot be saved ($status)',
    async ({ status, body, message }) => {
      succeedWith('secret_1');
      renderFilledCheckout();
      await payWithCard();

      failWith(status, body);
      await payWithCard();

      expect(screen.getByRole('alert')).toHaveTextContent(message);
      expect(mockPaidSecret).toHaveBeenLastCalledWith(null);
    },
  );

  test('creates a new order when the previous one was cancelled for being abandoned', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await payWithCard();

    failWith(409, { error: 'x', errorCode: 'OrderCancelledError' });
    succeedWith('secret_2');
    await payWithCard();

    expect(mockPaidSecret).toHaveBeenLastCalledWith('secret_2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows a general message when the network fails', async () => {
    mockFetch.mockRejectedValueOnce(new Error('offline'));
    renderFilledCheckout();

    await payWithCard();

    expect(screen.getByRole('alert')).toHaveTextContent('cardPaymentError');
    expect(mockPaidSecret).toHaveBeenCalledExactlyOnceWith(null);
  });
});

describe('Checkout physical payment', () => {
  const placePhysicalOrder = async () => {
    renderFilledCheckout();
    fireEvent.click(screen.getByRole('radio', { name: 'physicalPayment' }));
    fireEvent.click(await screen.findByText('placePhysicalOrder'));
  };

  test('opens the confirmation page after placing the order', async () => {
    const orderPlaced = placePhysicalOrder();
    mockFetch.mockResolvedValueOnce(
      Response.json({ orderId: 'order-1', status: 'PENDING' }, { status: 201 }),
    );
    await orderPlaced;

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/checkout/success',
        query: { order_id: 'order-1', payment_method: 'physical' },
      }),
    );
    expect(mockCompleteCheckout).toHaveBeenCalledWith('order-1');
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      totalCents: 2149,
      items: [{ id: 'cube', quantity: 1 }],
    });
  });

  test('removes the price warning when the customer accepts the changes', async () => {
    const orderPlaced = placePhysicalOrder();
    failWith(409, { error: 'x', errorCode: 'CheckoutTotalChangedError' });
    await orderPlaced;
    expect(await screen.findByText('CheckoutTotalChangedError')).toBeVisible();

    fireEvent.click(screen.getByText('accept changes'));

    expect(
      screen.queryByText('CheckoutTotalChangedError'),
    ).not.toBeInTheDocument();
  });

  test.each([
    {
      status: 409,
      body: {
        error: 'Insufficient stock for Cube',
        errorCode: 'InsufficientStockError',
      },
      message: 'InsufficientStockError',
    },
    {
      status: 401,
      body: { error: 'Authentication required' },
      message: 'signInRequired',
    },
    {
      status: 500,
      body: { error: 'Failed to create order' },
      message: 'physicalOrderError',
    },
  ])(
    'shows a translated message for a $status response',
    async ({ status, body, message }) => {
      const orderPlaced = placePhysicalOrder();
      failWith(status, body);
      await orderPlaced;

      expect(await screen.findByText(message)).toBeVisible();
      expect(screen.queryByText(body.error)).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    },
  );
});
