import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import AccountLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'AccountLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(cleanup);

describe('AccountLoading', () => {
  test('has the texts of the page that replaces it', async () => {
    const { container } = render(await AccountLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.AccountPage.title }),
    ).toBeVisible();
    expect(screen.getByText(en.AccountPage.description)).toBeVisible();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
  });
});
