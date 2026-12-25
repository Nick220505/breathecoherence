import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { OrderWithUser } from '@/features/orders/types';

import { UpdateOrderStatusDialog } from './update-order-status-dialog';

const { mockFetch, mockRefresh, translate } = vi.hoisted(() => {
  const errorCodes = ['OrderStatusTransitionError', 'InsufficientStockError'];

  return {
    mockFetch: vi.fn(),
    mockRefresh: vi.fn(),
    translate: Object.assign((key: string) => key, {
      has: (key: string) => errorCodes.includes(key),
    }),
  };
});

vi.mock('next-intl', () => ({ useTranslations: () => translate }));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const onOpenChange = vi.fn();

const buildDialog = (overrides: Partial<OrderWithUser> = {}) => (
  <UpdateOrderStatusDialog
    order={{
      id: 'order-1',
      status: 'PENDING',
      paymentMethod: 'CARD',
      totalCents: 10_000,
      createdAt: new Date(),
      user: 'user-1',
      itemCount: 1,
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: false,
      paidWithoutStockAt: null,
      ...overrides,
    }}
    open
    onOpenChange={onOpenChange}
  />
);

const renderDialog = (overrides: Partial<OrderWithUser> = {}) =>
  render(buildDialog(overrides));

const openStatusOptions = async () => {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  await user.click(screen.getByRole('combobox'));
  const options = await screen.findAllByRole('option');
  return { user, options };
};

const chooseStatusAndSave = async (label: string) => {
  const { user } = await openStatusOptions();
  await user.click(screen.getByRole('option', { name: label }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'update' })).toBeEnabled(),
  );
  await user.click(screen.getByRole('button', { name: 'update' }));
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('UpdateOrderStatusDialog', () => {
  test.each([
    { returnedUnits: 1 },
    { exchangedUnits: 1 },
    { hasOpenReturnRequest: true },
  ])('warns before shipping an order with %o', (returns) => {
    renderDialog({ status: 'PAID', ...returns });

    expect(screen.getByText('returnsWarning')).toBeInTheDocument();
  });

  test('does not mention returns when there are none', () => {
    renderDialog({ status: 'PAID' });

    expect(screen.queryByText('returnsWarning')).not.toBeInTheDocument();
  });

  test('renders the title, the description and both buttons', () => {
    renderDialog();

    expect(screen.getByText('title')).toBeInTheDocument();
    expect(screen.getByText('description')).toBeInTheDocument();
    expect(screen.getByText('cancel')).toBeInTheDocument();
    expect(screen.getByText('update')).toBeInTheDocument();
  });

  test.each<{
    overrides: Partial<OrderWithUser>;
    labels: string[];
  }>([
    {
      overrides: { status: 'PENDING', paymentMethod: 'PHYSICAL' },
      labels: ['status.paid', 'status.cancelled'],
    },
    {
      overrides: { status: 'PENDING', paymentMethod: 'CARD' },
      labels: ['status.paid'],
    },
    { overrides: { status: 'PAID' }, labels: ['status.shipped'] },
  ])(
    'offers only the next statuses for $overrides',
    async ({ overrides, labels }) => {
      renderDialog(overrides);

      const { options } = await openStatusOptions();

      expect(options.map((option) => option.textContent)).toEqual(labels);
    },
  );

  test('makes staff choose a status before updating', async () => {
    renderDialog();

    expect(screen.getByText('statusPlaceholder')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'update' })).toBeDisabled(),
    );
  });

  test.each<{ overrides: Partial<OrderWithUser>; warning: string }>([
    { overrides: { paymentMethod: 'PHYSICAL' }, warning: 'reservedWarning' },
    {
      overrides: { paymentMethod: 'CARD' },
      warning: 'unconfirmedPaymentWarning',
    },
    {
      overrides: { paymentMethod: null },
      warning: 'unconfirmedPaymentWarning',
    },
    {
      overrides: { status: 'PAID', paymentMethod: null },
      warning: 'unrecordedPaymentWarning',
    },
    {
      overrides: { paidWithoutStockAt: new Date('2026-01-01T00:00:00Z') },
      warning: 'paidWithoutStockWarning',
    },
  ])('warns with $warning for $overrides', ({ overrides, warning }) => {
    renderDialog(overrides);

    expect(screen.getByText(warning)).toBeInTheDocument();
  });

  test('shows no warning for an order with a confirmed payment', () => {
    renderDialog({ status: 'PAID' });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('saves the status, closes the dialog and refreshes the table', async () => {
    mockFetch.mockResolvedValueOnce(Response.json({ id: 'order-1' }));
    renderDialog({ paymentMethod: 'PHYSICAL' });

    await chooseStatusAndSave('status.cancelled');

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/orders/order-1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'CANCELLED' }),
      }),
    );
  });

  test('stays open while the status is being saved', async () => {
    const saveRequest = Promise.withResolvers<Response>();
    mockFetch.mockReturnValueOnce(saveRequest.promise);
    renderDialog({ status: 'PAID' });

    await chooseStatusAndSave('status.shipped');
    expect(
      await screen.findByRole('button', { name: 'updating' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'cancel' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalled();

    saveRequest.resolve(Response.json({ id: 'order-1' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  test('lets staff retry after a failed save', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Failed to fetch'));
    mockFetch.mockResolvedValueOnce(Response.json({ id: 'order-1' }));
    renderDialog({ status: 'PAID' });

    await chooseStatusAndSave('status.shipped');
    await screen.findByText('error');
    await userEvent.click(
      await screen.findByRole('button', { name: 'update' }),
    );

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('error')).not.toBeInTheDocument();
  });

  test('asks for the status again when another person changed the order', async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json(
        { error: 'x', errorCode: 'OrderStatusTransitionError' },
        { status: 409 },
      ),
    );
    renderDialog({ status: 'PAID' });

    await chooseStatusAndSave('status.shipped');

    expect(await screen.findByText('statusPlaceholder')).toBeInTheDocument();
    expect(screen.getByText('OrderStatusTransitionError')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'update' }),
    ).toBeDisabled();
  });

  test('shows only the conflict when the new statuses arrive', async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json(
        { error: 'x', errorCode: 'OrderStatusTransitionError' },
        { status: 409 },
      ),
    );
    const { rerender } = renderDialog({ status: 'PENDING' });
    await chooseStatusAndSave('status.paid');
    await screen.findByText('OrderStatusTransitionError');

    rerender(buildDialog({ status: 'PAID' }));

    const { options } = await openStatusOptions();
    expect(options.map((option) => option.textContent)).toContain(
      'status.shipped',
    );
    expect(screen.queryByText(/Invalid option/)).not.toBeInTheDocument();
    expect(screen.getByText('OrderStatusTransitionError')).toBeInTheDocument();
  });

  test('offers nothing for an order without next statuses', () => {
    renderDialog({ status: 'RETURNED' });

    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByText('statusPlaceholder')).toBeInTheDocument();
  });

  test.each(['OrderStatusTransitionError', 'InsufficientStockError'])(
    'explains %s and keeps the dialog open',
    async (errorCode) => {
      mockFetch.mockResolvedValueOnce(
        Response.json({ error: 'x', errorCode }, { status: 409 }),
      );
      renderDialog();

      await chooseStatusAndSave('status.paid');

      expect(await screen.findByText(errorCode)).toBeInTheDocument();
      expect(mockRefresh).toHaveBeenCalledOnce();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    },
  );
});
