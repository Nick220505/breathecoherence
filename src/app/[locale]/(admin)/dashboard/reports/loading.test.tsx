import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ReportsLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ReportsLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(cleanup);

describe('ReportsLoading', () => {
  test('has the texts of the page that replaces it', async () => {
    const { container } = render(await ReportsLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.ReportsPage.title }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: en.ReportsPage.incomeAndTax,
      }),
    ).toBeVisible();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
  });
});
