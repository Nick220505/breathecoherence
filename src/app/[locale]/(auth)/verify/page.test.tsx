import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import VerifyPage, { generateMetadata } from './page';

const { mockRedirect } = vi.hoisted(() => ({ mockRedirect: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'VerifyPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('./components/verification-form', () => ({
  VerificationForm: ({ email }: { email: string }) => <p>code for {email}</p>,
}));
vi.mock('./components/verification-loading', () => ({
  VerificationLoading: () => null,
}));

const openPage = async (searchParams: { email?: string | string[] }) =>
  render(
    await VerifyPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve(searchParams),
    }),
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VerifyPage', () => {
  test.each(['camila@example.com', '%'])(
    'asks for the code that was sent to %j',
    async (email) => {
      await openPage({ email });

      expect(screen.getByText(`code for ${email}`)).toBeVisible();
      expect(mockRedirect).not.toHaveBeenCalled();
    },
  );

  test.each([
    {},
    { email: '' },
    { email: ['camila@example.com', 'ana@example.com'] },
  ])(
    'sends a person to create an account when the address is %o',
    async (searchParams) => {
      await openPage(searchParams);

      expect(mockRedirect).toHaveBeenCalledWith({
        href: '/register',
        locale: 'en',
      });
      expect(screen.queryByText(/code for/)).not.toBeInTheDocument();
    },
  );

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Verify Your Email' });
  });
});
