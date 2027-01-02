import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { UserRole } from '@/features/auth/types';
import type {
  LowStockNotification,
  Notification,
} from '@/features/notifications/types';
import en from '@/messages/en.json';

import { NotificationCard } from './notification-card';

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="#details">{children}</a>
  ),
}));

const orderId = '3f2a91bc-0000-4000-8000-000000000000';
const createdAt = '2026-12-12T12:00:00.000Z';
const customer = {
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};

const lowStock: LowStockNotification = {
  id: 'low-stock-1',
  type: 'LOW_STOCK',
  productId: 'olive',
  productName: 'Olive',
  stock: 2,
  minStock: 5,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const appointment: Notification = {
  id: 'appointment-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  isUnread: true,
  createdAt,
};

const returnRequest: Notification = {
  id: 'return-1',
  type: 'RETURN_REQUEST',
  orderId,
  requestType: 'RETURN',
  items: [],
  status: 'REQUESTED',
  reason: 'It arrived broken',
  refundCents: null,
  createdAt,
  ...customer,
};

const onDismissAlert = vi.fn();

const renderCard = (notification: Notification, role: UserRole = 'ADMIN') =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <NotificationCard
        notification={notification}
        role={role}
        isNew
        onNavigate={vi.fn()}
        onDismissAlert={onDismissAlert}
        onResolve={vi.fn()}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NotificationCard', () => {
  test.each<[Notification, RegExp]>([
    [
      {
        id: 'order-1',
        type: 'ORDER',
        orderId,
        status: 'PAID',
        isPaidWithoutStock: false,
        createdAt,
      },
      /^Order #3f2a91bc$/,
    ],
    [
      {
        id: 'payment-1',
        type: 'UNFULFILLED_PAYMENT',
        orderId,
        createdAt,
        ...customer,
      },
      /not enough stock/,
    ],
    [
      {
        id: 'refund-1',
        type: 'REFUND',
        orderId,
        amountCents: 2_550,
        provider: null,
        status: 'PENDING',
        createdAt,
      },
      /back by hand/,
    ],
    [lowStock, /minimum stock level/],
    [appointment, /was booked/],
    [returnRequest, /requested a return/],
  ])('shows the notice that matches $type', (notification, text) => {
    renderCard(notification);

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  test('passes on the inventory alert that was resolved', async () => {
    const user = userEvent.setup();
    renderCard(lowStock);

    await user.click(
      screen.getByRole('button', { name: 'Mark inventory alert as resolved' }),
    );

    expect(onDismissAlert).toHaveBeenCalledExactlyOnceWith(lowStock);
  });

  test('shows the appointment fee only to customers', () => {
    renderCard(appointment, 'USER');
    expect(screen.getByText(/Appointment fee/)).toBeInTheDocument();
    cleanup();

    renderCard(appointment, 'THERAPIST');
    expect(screen.queryByText(/Appointment fee/)).not.toBeInTheDocument();
  });

  test.each([
    ['ADMIN', true],
    ['EMPLOYEE', true],
    ['THERAPIST', false],
    ['USER', false],
  ] as const)('lets %s decide on a return request: %s', (role, canDecide) => {
    renderCard(returnRequest, role);

    expect(screen.queryAllByRole('button', { name: 'Approve' })).toHaveLength(
      canDecide ? 1 : 0,
    );
  });
});
