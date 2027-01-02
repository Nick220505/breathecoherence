import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import OrdersLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'OrdersLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(cleanup);

describe('OrdersLoading', () => {
  test('has the title of the page and nothing to press until it is ready', async () => {
    render(await OrdersLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.OrdersPage.title }),
    ).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
