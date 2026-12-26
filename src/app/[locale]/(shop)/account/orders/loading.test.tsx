import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import OrderHistoryLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'OrderHistoryLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(() => {
  cleanup();
});

describe('OrderHistoryLoading', () => {
  test('has the texts and the columns of the page that replaces it', async () => {
    render(await OrderHistoryLoading());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: en.OrderHistoryPage.title,
      }),
    ).toBeVisible();
    expect(screen.getByText(en.OrderHistoryPage.subtitle)).toBeVisible();
    expect(
      screen.getAllByRole('columnheader').map(({ textContent }) => textContent),
    ).toEqual([
      en.OrderHistoryPage.orderId,
      en.OrderHistoryPage.date,
      en.OrderHistoryPage.paymentMethod,
      en.OrderHistoryPage.status,
      en.OrderHistoryPage.total,
      en.OrderHistoryPage.actions,
    ]);
  });

  test('does not claim that there are no orders', async () => {
    render(await OrderHistoryLoading());

    expect(
      screen.queryByText(en.OrderHistoryPage.noOrdersTitle),
    ).not.toBeInTheDocument();
  });
});
