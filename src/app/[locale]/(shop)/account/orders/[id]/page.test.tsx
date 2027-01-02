import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { OrderNotFoundError } from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { LocalizedOrder } from '@/features/orders/types';
import { returnService } from '@/features/returns/service';
import type { OrderReturns } from '@/features/returns/types';
import en from '@/messages/en.json';

import OrderDetailPage, { generateMetadata } from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'OrderDetailPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  redirect: mockRedirect,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getLocalizedById: vi.fn() },
}));
vi.mock('@/features/returns/service', () => ({
  returnService: { getByOrder: vi.fn() },
}));

const createdAt = new Date('2026-12-01T15:00:00.000Z');

const order: LocalizedOrder = {
  id: '1a2b3c4d-0000-0000-0000-000000000000',
  userId: 'user-1',
  status: 'PAID',
  paymentMethod: 'CARD',
  paypalOrderId: null,
  totalCents: 5_300,
  stateTaxCents: null,
  countyTaxCents: null,
  taxCounty: null,
  customerName: 'Camila Customer',
  customerEmail: 'camila@example.com',
  shippingAddress: '123 Main St',
  shippingCity: 'Austin',
  shippingState: 'TX',
  shippingZipCode: '78701',
  notes: null,
  reservedUntil: null,
  paidWithoutStockAt: null,
  confirmationEmailSentAt: createdAt,
  createdAt,
  updatedAt: createdAt,
  items: [
    {
      id: 'item-1',
      orderId: '1a2b3c4d-0000-0000-0000-000000000000',
      productId: 'product-1',
      productName: 'Rose Quartz',
      productDescription: null,
      customBlendEssenceIds: null,
      essenceNames: null,
      base: null,
      quantity: 2,
      priceCents: 2_500,
      taxCents: null,
      createdAt,
      updatedAt: createdAt,
      product: null,
    },
  ],
};
const noReturns: OrderReturns = {
  requests: [],
  refunds: [],
  returnableItems: [],
};

const openPage = async ({
  overrides = {},
  returns = {},
}: {
  overrides?: Partial<LocalizedOrder>;
  returns?: Partial<OrderReturns>;
} = {}) => {
  vi.mocked(orderService.getLocalizedById).mockResolvedValue({
    ...order,
    ...overrides,
  });
  vi.mocked(returnService.getByOrder).mockResolvedValue({
    ...noReturns,
    ...returns,
  });
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await OrderDetailPage({
        params: Promise.resolve({ locale: 'en', id: order.id }),
        searchParams: Promise.resolve({}),
      })}
    </NextIntlClientProvider>,
  );
};

const getAmount = (label: string) =>
  screen.getByText(label, { selector: 'dt' }).nextElementSibling;

describe('OrderDetailPage', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: 'user-1' } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows what the customer bought, what they paid and where it goes', async () => {
    await openPage({ overrides: { notes: 'Leave it at the door' } });

    expect(orderService.getLocalizedById).toHaveBeenCalledWith(
      order.id,
      'en',
      'user-1',
    );
    expect(screen.getByText('#1a2b3c4d')).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Rose Quartz' }),
    ).toBeVisible();
    expect(screen.getByText('Quantity: 2')).toBeVisible();
    expect(getAmount('Subtotal')).toHaveTextContent('$50.00');
    expect(getAmount('Sales tax')).toHaveTextContent('$3.00');
    expect(getAmount('Total')).toHaveTextContent('$53.00');
    expect(screen.getByText('Card')).toBeVisible();
    expect(screen.getByText('Camila Customer')).toBeVisible();
    expect(screen.getByText('Austin, TX 78701')).toBeVisible();
    expect(screen.getByText('Leave it at the door')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('leaves out the delivery and the notes that the order does not have', async () => {
    await openPage({ overrides: { shippingAddress: null } });

    expect(screen.queryByText('Delivery Details')).not.toBeInTheDocument();
    expect(screen.queryByText('Order Notes')).not.toBeInTheDocument();
  });

  test.each([
    {
      name: 'a card payment that was not finished',
      overrides: { status: 'PENDING' as const },
      message: 'We have not registered any payment for this order.',
    },
    {
      name: 'a reservation to pay at the store',
      overrides: {
        status: 'PENDING' as const,
        paymentMethod: 'PHYSICAL' as const,
        reservedUntil: '2027-01-06',
      },
      message: 'Your items are reserved until Jan 6, 2027.',
    },
    {
      name: 'a payment that arrived after the stock ran out',
      overrides: { status: 'PENDING' as const, paidWithoutStockAt: createdAt },
      message: 'We received your payment, but an item sold out',
    },
  ])('explains $name', async ({ overrides, message }) => {
    await openPage({ overrides });

    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent(message);
  });

  test('does not talk about a reservation that already ended', async () => {
    await openPage({
      overrides: {
        status: 'CANCELLED',
        paymentMethod: 'PHYSICAL',
        reservedUntil: '2027-01-06',
      },
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeVisible();
  });

  test('offers a return only while there is something to return', async () => {
    await openPage();
    const name = en.RequestReturnButton.request;
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    cleanup();

    await openPage({
      returns: {
        returnableItems: [
          {
            orderItemId: 'item-1',
            productName: 'Rose Quartz',
            essenceNames: null,
            base: null,
            availableQuantity: 2,
          },
        ],
      },
    });

    expect(screen.getByRole('button', { name })).toBeEnabled();
  });

  test('shows the requests and the money that was given back', async () => {
    await openPage({
      returns: {
        requests: [
          {
            id: 'return-1',
            type: 'RETURN',
            status: 'APPROVED',
            reason: 'It arrived broken',
            orderId: order.id,
            requesterId: 'user-1',
            reviewedById: 'staff-1',
            reviewedAt: createdAt,
            createdAt,
            updatedAt: createdAt,
            items: [
              {
                productName: 'Rose Quartz',
                essenceNames: null,
                base: null,
                quantity: 1,
              },
            ],
          },
        ],
        refunds: [
          {
            id: 'refund-1',
            orderId: order.id,
            amountCents: 2_650,
            status: 'SUCCEEDED',
            failureReason: null,
            provider: 'STRIPE',
            isSent: true,
            createdAt,
          },
        ],
      },
    });

    expect(screen.getByText('It arrived broken')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: en.OrderRefunds.title }),
    ).toBeVisible();
    expect(screen.getByText('$26.50')).toBeVisible();
  });

  test('uses the photo of the product and a drawing when it has none', async () => {
    const [item] = order.items;
    await openPage({
      overrides: {
        items: [
          item,
          {
            ...item,
            id: 'item-2',
            productName: 'Olive',
            product: {
              id: 'product-2',
              name: 'Olive',
              description: 'An essence',
              priceCents: 2_500,
              imageUrl: '/photos/olive.webp',
              categoryId: 'category-1',
            },
          },
        ],
      },
    });

    const [drawing, photo] = screen
      .getAllByRole('listitem')
      .filter((listItem) => listItem.querySelector('h2'));
    expect(drawing.querySelector('svg')).toBeInTheDocument();
    expect(drawing.querySelector('img')).not.toBeInTheDocument();
    expect(photo.querySelector('img')?.getAttribute('src')).toContain(
      'olive.webp',
    );
  });

  test('shows the photo of the custom blends in a custom blend', async () => {
    await openPage({
      overrides: {
        items: [
          {
            ...order.items[0],
            productId: null,
            customBlendEssenceIds: ['olive', 'aspen'],
            essenceNames: ['Olive', 'Aspen'],
            base: 'brandy',
          },
        ],
      },
    });

    const [blend] = screen
      .getAllByRole('listitem')
      .filter((listItem) => listItem.querySelector('h2'));
    expect(blend.querySelector('img')?.getAttribute('src')).toContain(
      encodeURIComponent('/images/custom-blend.jpg'),
    );
  });

  test('goes back to the list', async () => {
    await openPage();

    expect(
      screen.getByRole('link', { name: en.OrderDetailPage.orders }),
    ).toHaveAttribute('href', '/account/orders');
  });

  test('says that an order of another person was not found', async () => {
    vi.mocked(orderService.getLocalizedById).mockRejectedValue(
      new OrderNotFoundError(),
    );

    render(
      await OrderDetailPage({
        params: Promise.resolve({
          locale: 'en',
          id: 'order-of-another-person',
        }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Order Not Found' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Back to Orders' }),
    ).toHaveAttribute('href', '/account/orders');
    expect(returnService.getByOrder).not.toHaveBeenCalled();
  });

  test('leaves any other failure to the error page', async () => {
    vi.mocked(orderService.getLocalizedById).mockRejectedValue(
      new Error('The database is not available'),
    );

    await expect(
      OrderDetailPage({
        params: Promise.resolve({ locale: 'en', id: order.id }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('The database is not available');
  });

  test('sends a visitor to sign in without loading the order', async () => {
    mockGetSession.mockResolvedValue(null);

    render(
      await OrderDetailPage({
        params: Promise.resolve({ locale: 'en', id: order.id }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/login', locale: 'en' });
    expect(orderService.getLocalizedById).not.toHaveBeenCalled();
  });

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Order Details' });
  });
});
