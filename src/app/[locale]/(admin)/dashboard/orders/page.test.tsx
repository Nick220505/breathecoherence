import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from '@/features/orders/service';
import en from '@/messages/en.json';

import OrdersPage, { generateMetadata } from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'OrdersPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
  }: {
    href: { pathname: string; query: { page: number } };
    children: React.ReactNode;
  }) => <a href={`${href.pathname}?page=${href.query.page}`}>{children}</a>,
  redirect: mockRedirect,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getPage: vi.fn() },
}));

const openPage = async (page?: string) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await OrdersPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({ page }),
      })}
    </NextIntlClientProvider>,
  );

describe('OrdersPage', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });
    vi.mocked(orderService.getPage).mockResolvedValue({
      items: [
        {
          id: 'order-1',
          totalCents: 2_119,
          status: 'PAID',
          paymentMethod: 'CARD',
          paidWithoutStockAt: null,
          createdAt: new Date('2026-12-01T15:00:00.000Z'),
          user: 'camila@example.com',
          itemCount: 1,
          returnedUnits: 0,
          exchangedUnits: 0,
          hasOpenReturnRequest: false,
        },
      ],
      page: 1,
      pageCount: 2,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows the orders and the way to the older ones', async () => {
    await openPage();

    expect(orderService.getPage).toHaveBeenCalledWith(1);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Order Management' }),
    ).toBeVisible();
    expect(
      screen.getByRole('row', { name: /camila@example\.com/ }),
    ).toHaveTextContent('$21.19');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/dashboard/orders?page=2',
    );
  });

  test('asks for the page of the address', async () => {
    await openPage('2');

    expect(orderService.getPage).toHaveBeenCalledWith(2);
  });

  test('sends a customer to the store without loading the orders', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'USER' } });

    await openPage();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'en' });
    expect(orderService.getPage).not.toHaveBeenCalled();
  });

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Order Management' });
  });
});
