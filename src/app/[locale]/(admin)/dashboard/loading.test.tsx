import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import DashboardLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'DashboardLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(cleanup);

describe('DashboardLoading', () => {
  test('has the texts of the page that replaces it', async () => {
    const { container } = render(await DashboardLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.DashboardPage.title }),
    ).toBeVisible();

    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
  });
});
