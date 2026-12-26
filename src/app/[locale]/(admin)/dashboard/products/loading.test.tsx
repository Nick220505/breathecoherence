import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ProductsLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ProductsLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(cleanup);

describe('ProductsLoading', () => {
  test('has the title of the page and nothing to press until it is ready', async () => {
    render(await ProductsLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.ProductsPage.title }),
    ).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
