import { use } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import CheckoutSuccessPage, { generateMetadata } from './page';

const { address } = vi.hoisted(() => ({
  address: Promise.withResolvers<string>(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'CheckoutSuccessPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('./components/checkout-success', () => ({
  CheckoutSuccess: () => <p>receipt of {use(address.promise)}</p>,
}));

afterEach(() => {
  cleanup();
});

describe('CheckoutSuccessPage', () => {
  test('announces that it is loading until the order of the address is known', async () => {
    const page = await CheckoutSuccessPage();
    await act(async () => {
      render(page);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Loading');

    await act(async () => address.resolve('order-1'));

    expect(screen.getByText('receipt of order-1')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('names the browser tab and stays out of the search engines', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Order Confirmation',
      robots: { index: false },
    });
  });
});
