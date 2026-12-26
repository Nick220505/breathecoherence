import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ResetPasswordContent } from './reset-password-content';

const { mockRedirect } = vi.hoisted(() => ({ mockRedirect: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
}));
vi.mock('@/i18n/navigation', () => ({
  redirect: mockRedirect,
}));
vi.mock('./reset-password-form', () => ({
  ResetPasswordForm: ({ email }: { email: string }) => (
    <p>new password for {email}</p>
  ),
}));

const openPage = async (searchParams: { email?: string | string[] }) =>
  render(
    await ResetPasswordContent({ searchParams: Promise.resolve(searchParams) }),
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ResetPasswordContent', () => {
  test('asks for the new password of the account in the address', async () => {
    await openPage({ email: 'camila@example.com' });

    expect(
      screen.getByText('new password for camila@example.com'),
    ).toBeVisible();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test.each([
    {},
    { email: '' },
    { email: ['camila@example.com', 'ana@example.com'] },
  ])(
    'asks for the email first when the address is %o',
    async (searchParams) => {
      await openPage(searchParams);

      expect(mockRedirect).toHaveBeenCalledWith({
        href: '/forgot-password',
        locale: 'en',
      });
      expect(screen.queryByText(/new password for/)).not.toBeInTheDocument();
    },
  );
});
