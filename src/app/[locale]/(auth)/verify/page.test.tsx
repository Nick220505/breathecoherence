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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VerifyPage', () => {
  test.each(['camila@example.com', 'camila%40example.com'])(
    'asks for the code that was sent to %s',
    async (email) => {
      render(await VerifyPage({ searchParams: Promise.resolve({ email }) }));

      expect(screen.getByText('code for camila@example.com')).toBeVisible();
      expect(mockRedirect).not.toHaveBeenCalled();
    },
  );

  test.each([undefined, Promise.resolve({}), Promise.resolve({ email: '' })])(
    'sends a person without an email to create an account',
    async (searchParams) => {
      render(await VerifyPage({ searchParams }));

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
