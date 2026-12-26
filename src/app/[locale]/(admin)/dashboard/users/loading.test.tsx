import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { UserTable } from './components/user-table';
import UsersLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'UsersLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/auth-client', () => ({ authClient: {} }));

const getColumns = () =>
  screen.getAllByRole('columnheader').map(({ textContent }) => textContent);

afterEach(() => {
  cleanup();
});

describe('UsersLoading', () => {
  test('does not let anyone add a person before the page is ready', async () => {
    render(await UsersLoading());

    expect(screen.getByText(en.UsersPage.title)).toBeVisible();
    expect(
      screen.getByRole('button', { name: en.CreateUserButton.addUser }),
    ).toBeDisabled();
  });

  test('has the columns of the table that replaces it', async () => {
    render(await UsersLoading());
    const loadingColumns = getColumns();
    cleanup();

    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <UserTable users={[]} />
      </NextIntlClientProvider>,
    );

    expect(loadingColumns).toEqual(getColumns());
  });
});
