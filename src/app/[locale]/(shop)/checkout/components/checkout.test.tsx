import { useState } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { UseFormReturn } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { Checkout as CheckoutForm } from '@/features/orders/validators';

import { Checkout } from './checkout';

interface MockElementsProps {
  children: React.ReactNode;
  options: { clientSecret: string };
}

const {
  cartState,
  mockCompleteCheckout,
  mockFetch,
  mockPush,
  mockRefreshCart,
  mockUseSession,
  translate,
} = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  const errorCodes = ['CheckoutTotalChangedError', 'InsufficientStockError'];

  return {
    cartState: { cart: [{}], isCartReady: true, total: 0 },
    mockFetch: vi.fn(),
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

vi.mock('@/components/providers/cart-provider', () => ({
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
  Elements: ({ children, options }: MockElementsProps) => {
    const [mountedClientSecret] = useState(options.clientSecret);
    return <div data-testid={mountedClientSecret}>{children}</div>;
  },
}));

vi.mock('./checkout-order-summary', () => ({
  CheckoutOrderSummary: () => null,
}));

vi.mock('./paypal-payment-button', () => ({
  PayPalPaymentButton: () => null,
}));

vi.mock('./stripe-payment-form', () => ({
  StripePaymentForm: ({ orderId }: { orderId: string }) => (
    <div data-testid="stripe-payment-form">{orderId}</div>
  ),
}));

vi.mock('./shipping-form-fields', () => ({
  ShippingFormFields: ({ form }: { form: UseFormReturn<CheckoutForm> }) => (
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
  ),
}));

const setCartQuantity = (quantity: number) => {
  cartState.cart = [{ id: 'cube', name: 'Cube', priceCents: 1999, quantity }];
  cartState.total = 1999 * quantity;
};

const failWith = (status: number, body: object) =>
  mockFetch.mockResolvedValueOnce(Response.json(body, { status }));

const succeedWith = (clientSecret: string) =>
  mockFetch.mockResolvedValueOnce(
    Response.json({ clientSecret, orderId: `order-${clientSecret}` }),
  );

const renderFilledCheckout = () => {
  const view = render(<Checkout />);
  fireEvent.click(screen.getByText('fill form'));
  return view;
};

beforeEach(() => {
  setCartQuantity(1);
  mockFetch.mockReset();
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
    expect(screen.queryByText('guest.title')).not.toBeInTheDocument();
  });

  test('tells visitors at the top that they need to sign in', () => {
    mockUseSession.mockReturnValue({ data: null, isPending: false });
    render(<Checkout />);

    expect(screen.getByText('guest.title')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'guest.signIn' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(
      screen.getByRole('link', { name: 'guest.createAccount' }),
    ).toHaveAttribute('href', '/register');
  });
});

describe('Checkout card payment', () => {
  test('shows the card form once the payment is set up', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();

    expect(await screen.findByTestId('stripe-payment-form')).toBeVisible();
    expect(screen.queryByText('retryCardPayment')).not.toBeInTheDocument();
  });

  test('explains a known error returned by the API', async () => {
    failWith(409, { error: 'x', errorCode: 'InsufficientStockError' });
    renderFilledCheckout();

    expect(await screen.findByText('InsufficientStockError')).toBeVisible();
    expect(screen.queryByText('loadingPaymentForm')).not.toBeInTheDocument();
  });

  test('refreshes the cart when the total changed', async () => {
    failWith(409, { error: 'x', errorCode: 'CheckoutTotalChangedError' });
    renderFilledCheckout();

    expect(await screen.findByText('CheckoutTotalChangedError')).toBeVisible();
    expect(mockRefreshCart).toHaveBeenCalledTimes(2);
  });

  test('keeps saying why the total changed next to the new card form', async () => {
    failWith(409, { error: 'x', errorCode: 'CheckoutTotalChangedError' });
    setCartQuantity(2);
    const { rerender } = renderFilledCheckout();
    await screen.findByText('CheckoutTotalChangedError');

    succeedWith('secret_1');
    setCartQuantity(1);
    rerender(<Checkout />);

    expect(await screen.findByTestId('stripe-payment-form')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'CheckoutTotalChangedError',
    );
  });

  test('shows a general message for an unknown error', async () => {
    failWith(500, { error: 'Error creating payment intent' });
    renderFilledCheckout();

    expect(await screen.findByText('cardPaymentError')).toBeVisible();
  });

  test('asks a signed out customer to sign in', async () => {
    failWith(401, { error: 'Authentication required' });
    renderFilledCheckout();

    expect(await screen.findByText('signInRequired')).toBeVisible();
  });

  test('shows a general message when the network fails', async () => {
    mockFetch.mockRejectedValueOnce(new Error('offline'));
    renderFilledCheckout();

    expect(await screen.findByText('cardPaymentError')).toBeVisible();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  test('loads the card form after a successful retry', async () => {
    failWith(500, { error: 'Error creating payment intent' });
    renderFilledCheckout();
    const retryButton = await screen.findByText('retryCardPayment');

    succeedWith('secret_1');
    fireEvent.click(retryButton);

    expect(await screen.findByTestId('stripe-payment-form')).toBeVisible();
    expect(screen.queryByText('cardPaymentError')).not.toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  test('tries again on its own when the cart changes', async () => {
    failWith(409, { error: 'x', errorCode: 'InsufficientStockError' });
    setCartQuantity(2);
    const { rerender } = renderFilledCheckout();
    await screen.findByText('InsufficientStockError');

    succeedWith('secret_1');
    setCartQuantity(1);
    rerender(<Checkout />);

    expect(await screen.findByTestId('stripe-payment-form')).toBeVisible();
    expect(screen.queryByText('retryCardPayment')).not.toBeInTheDocument();
  });

  test('pays with the newest payment when the cart changes', async () => {
    succeedWith('secret_1');
    const { rerender } = renderFilledCheckout();
    await screen.findByTestId('secret_1');

    succeedWith('secret_2');
    setCartQuantity(2);
    rerender(<Checkout />);

    expect(await screen.findByTestId('secret_2')).toBeVisible();
    expect(screen.queryByTestId('secret_1')).not.toBeInTheDocument();
    expect(screen.getByTestId('stripe-payment-form')).toHaveTextContent(
      'order-secret_2',
    );
  });

  test('hides the old card form until the payment for the changed cart is ready', async () => {
    succeedWith('secret_1');
    const { rerender } = renderFilledCheckout();
    await screen.findByTestId('secret_1');

    const newPayment = Promise.withResolvers<Response>();
    mockFetch.mockReturnValueOnce(newPayment.promise);
    setCartQuantity(2);
    rerender(<Checkout />);

    expect(await screen.findByText('loadingPaymentForm')).toBeVisible();
    expect(screen.queryByTestId('secret_1')).not.toBeInTheDocument();

    newPayment.resolve(
      Response.json({ clientSecret: 'secret_2', orderId: 'order-2' }),
    );
    expect(await screen.findByTestId('secret_2')).toBeVisible();
  });

  test('keeps each payment with its own order when the cart changes back', async () => {
    succeedWith('secret_1');
    const { rerender } = renderFilledCheckout();
    await screen.findByTestId('secret_1');

    succeedWith('secret_2');
    setCartQuantity(2);
    rerender(<Checkout />);
    await screen.findByTestId('secret_2');

    setCartQuantity(1);
    rerender(<Checkout />);

    await screen.findByTestId('secret_1');
    expect(screen.getByTestId('stripe-payment-form')).toHaveTextContent(
      'order-secret_1',
    );
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  test('sends the order notes with the payment', async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await screen.findByTestId('secret_1');

    const paymentIntentRequest = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(paymentIntentRequest).toMatchObject({
      totalCents: 2119,
      items: [{ id: 'cube', quantity: 1 }],
    });
    expect(paymentIntentRequest.shippingDetails).toEqual({
      name: 'Test Buyer',
      email: 'buyer@example.com',
      address: '123 Main St',
      city: 'Austin',
      state: 'TX',
      zipCode: '78701',
      orderNotes: 'Ring twice',
    });
  });

  test('never shows the previous card form after a failed cart change', async () => {
    succeedWith('secret_1');
    const { rerender } = renderFilledCheckout();
    await screen.findByTestId('stripe-payment-form');

    failWith(500, { error: 'Error creating payment intent' });
    setCartQuantity(2);
    rerender(<Checkout />);
    const retryButton = await screen.findByText('retryCardPayment');

    mockFetch.mockReturnValueOnce(new Promise(() => undefined));
    fireEvent.click(retryButton);

    expect(await screen.findByText('loadingPaymentForm')).toBeVisible();
    expect(screen.queryByTestId('stripe-payment-form')).not.toBeInTheDocument();
  });
});

describe('Checkout physical payment', () => {
  const placePhysicalOrder = async () => {
    succeedWith('secret_1');
    renderFilledCheckout();
    await screen.findByTestId('secret_1');
    fireEvent.click(screen.getByLabelText('physicalPayment'));
    fireEvent.click(await screen.findByText('placePhysicalOrder'));
  };

  test('opens the confirmation page after placing the order', async () => {
    const orderPlaced = placePhysicalOrder();
    await screen.findByTestId('secret_1');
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
    expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({
      totalCents: 2119,
      items: [{ id: 'cube', quantity: 1 }],
    });
  });

  test('removes the price warning when the customer accepts the changes', async () => {
    const orderPlaced = placePhysicalOrder();
    await screen.findByTestId('secret_1');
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
      await screen.findByTestId('secret_1');
      failWith(status, body);
      await orderPlaced;

      expect(await screen.findByText(message)).toBeVisible();
      expect(screen.queryByText(body.error)).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    },
  );
});
