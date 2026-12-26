import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type {
  LowStockNotification,
  OrderNotification,
} from '@/features/notifications/types';

import { useDismissedAlerts } from './use-dismissed-alerts';

const STORAGE_KEY = 'breathecoherence-dismissed-low-stock-employee-1';

const oliveAlert: LowStockNotification = {
  id: 'low-stock-olive',
  type: 'LOW_STOCK',
  productId: 'olive',
  productName: 'Olive',
  stock: 1,
  minStock: 5,
  createdAt: '2026-12-12T12:00:00.000Z',
};
const aspenAlert: LowStockNotification = {
  ...oliveAlert,
  id: 'low-stock-aspen',
  productId: 'aspen',
  productName: 'Aspen',
};
const orderNotice: OrderNotification = {
  id: 'order-1',
  type: 'ORDER',
  orderId: 'order-1',
  status: 'SHIPPED',
  isPaidWithoutStock: false,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const renderAlerts = (userId = 'employee-1') =>
  renderHook(() => useDismissedAlerts(userId)).result;

const dismiss = (
  result: ReturnType<typeof renderAlerts>,
  alert: LowStockNotification,
) => act(() => result.current.dismissAlert(alert));

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('useDismissedAlerts', () => {
  test('hides only the alert that was dismissed', () => {
    const result = renderAlerts();

    dismiss(result, oliveAlert);

    expect(result.current.isDismissed(oliveAlert)).toBe(true);
    expect(result.current.isDismissed(aspenAlert)).toBe(false);
    expect(result.current.isDismissed(orderNotice)).toBe(false);
  });

  test('shows again a product that runs low another time', () => {
    const result = renderAlerts();
    dismiss(result, oliveAlert);

    expect(
      result.current.isDismissed({
        ...oliveAlert,
        createdAt: '2026-12-20T12:00:00.000Z',
      }),
    ).toBe(false);
  });

  test('remembers the dismissed alerts after a reload', () => {
    const result = renderAlerts();
    dismiss(result, oliveAlert);
    dismiss(result, aspenAlert);

    const reloaded = renderAlerts();
    act(() => reloaded.current.syncDismissedAlerts([oliveAlert, aspenAlert]));

    expect(reloaded.current.isDismissed(oliveAlert)).toBe(true);
    expect(reloaded.current.isDismissed(aspenAlert)).toBe(true);
  });

  test('forgets the alerts that are no longer active', () => {
    const result = renderAlerts();
    dismiss(result, oliveAlert);
    dismiss(result, aspenAlert);

    act(() => result.current.syncDismissedAlerts([orderNotice, aspenAlert]));

    expect(result.current.isDismissed(oliveAlert)).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '')).toEqual([
      `aspen:${aspenAlert.createdAt}`,
    ]);
  });

  test('keeps the alerts of each person apart', () => {
    dismiss(renderAlerts('employee-1'), oliveAlert);

    const otherPerson = renderAlerts('employee-2');
    act(() => otherPerson.current.syncDismissedAlerts([oliveAlert]));

    expect(otherPerson.current.isDismissed(oliveAlert)).toBe(false);
  });

  test.each(['not json', '{"olive":true}'])(
    'starts from zero when the browser holds %s',
    (storedAlerts) => {
      window.localStorage.setItem(STORAGE_KEY, storedAlerts);
      const result = renderAlerts();

      act(() => result.current.syncDismissedAlerts([oliveAlert]));

      expect(result.current.isDismissed(oliveAlert)).toBe(false);
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('[]');
      expect(console.error).toHaveBeenCalledOnce();
    },
  );
});
