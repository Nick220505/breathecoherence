import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { orderService } from '@/features/orders/service';
import en from '@/messages/en.json';

import OrderHistoryPage, { generateMetadata } from './page';

interface OrderHref {
  pathname: string;
  params: { id: string };
  query?: { guestId: string };
}

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'OrderHistoryPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
  }: {
    href: string | OrderHref;
    children: React.ReactNode;
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname.replace('[id]', href.params.id)}?${new URLSearchParams({ ...href.query })}`
      }
    >
      {children}
    </a>
  ),
  redirect: mockRedirect,
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getAll: vi.fn() },
}));

const order: Awaited<ReturnType<typeof orderService.getAll>>[number] = {
  id: '1a2b3c4d-0000-0000-0000-000000000000',
  totalCents: 2_119,
  status: 'PAID',
  paymentMethod: 'CARD',
  paidWithoutStockAt: null,
  createdAt: new Date('2026-12-02T02:00:00.000Z'),
  user: 'camila@example.com',
  itemCount: 1,
  returnedUnits: 0,
  exchangedUnits: 0,
  hasOpenReturnRequest: false,
};

const openPage = async (
  orders: (typeof order)[],
  searchParams: { guestId?: string | string[] } = {},
) => {
  mockGetSession.mockResolvedValue({ user: { id: 'user-1' } });
  vi.mocked(orderService.getAll).mockResolvedValue(orders);
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await OrderHistoryPage({ searchParams: Promise.resolve(searchParams) })}
    </NextIntlClientProvider>,
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('OrderHistoryPage', () => {
  test('shows only the orders of the customer, each with a link to its details', async () => {
    await openPage([order]);

    expect(orderService.getAll).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Order History' }),
    ).toBeVisible();
    const row = screen.getByRole('row', { name: /#1a2b3c4d/ });
    expect(row).toHaveTextContent('Dec 1, 2026');
    expect(row).toHaveTextContent('Card');
    expect(row).toHaveTextContent('Paid');
    expect(row).toHaveTextContent('$21.19');
    expect(screen.getByRole('link', { name: 'View Details' })).toHaveAttribute(
      'href',
      '/account/orders/1a2b3c4d-0000-0000-0000-000000000000?',
    );
  });

  test('does not call an order paid when its payment was never finished', async () => {
    await openPage([{ ...order, status: 'PENDING' }]);

    expect(screen.getByText('Payment not completed')).toBeVisible();
    expect(screen.queryByText('Paid')).not.toBeInTheDocument();
  });

  test('keeps the guest order in the address of the details', async () => {
    await openPage([order], { guestId: 'guest-1' });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Your Order' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'View Details' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\?guestId=guest-1$/),
    );
  });

  test('ignores a guest order that is repeated in the address', async () => {
    await openPage([order], { guestId: ['guest-1', 'guest-2'] });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Order History' }),
    ).toBeVisible();
  });

  test('invites a customer without orders to the store', async () => {
    await openPage([]);

    expect(
      screen.getByRole('heading', { level: 1, name: 'No Orders Yet' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Browse Products' }),
    ).toHaveAttribute('href', '/store');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('sends a visitor to sign in without loading any order', async () => {
    mockGetSession.mockResolvedValue(null);

    render(await OrderHistoryPage({ searchParams: Promise.resolve({}) }));

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/login', locale: 'en' });
    expect(orderService.getAll).not.toHaveBeenCalled();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Order History',
      description: 'View and track your orders',
    });
  });
});
