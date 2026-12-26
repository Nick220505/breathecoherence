import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ProductLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ProductLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductLoading', () => {
  test('announces that the page is loading', async () => {
    render(await ProductLoading());

    expect(screen.getByRole('status', { name: 'Loading' })).toBeVisible();
  });
});
