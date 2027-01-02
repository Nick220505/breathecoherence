import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import OrderDetailLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'OrderDetailLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(() => {
  cleanup();
});

describe('OrderDetailLoading', () => {
  test('has the title of the page without claiming that the order is missing', async () => {
    render(await OrderDetailLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.OrderDetailPage.title }),
    ).toBeVisible();
    expect(
      screen.queryByText(en.OrderDetailPage.notFoundTitle),
    ).not.toBeInTheDocument();
  });
});
