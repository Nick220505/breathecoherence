import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { VerificationContent } from './verification-content';

const { mockRedirect } = vi.hoisted(() => ({ mockRedirect: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('./verification-form', () => ({
  VerificationForm: ({ email }: { email: string }) => <p>code for {email}</p>,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VerificationContent', () => {
  test.each(['camila@example.com', 'camila%40example.com'])(
    'asks for the code that was sent to %s',
    async (email) => {
      render(
        await VerificationContent({ searchParams: Promise.resolve({ email }) }),
      );

      expect(screen.getByText('code for camila@example.com')).toBeVisible();
      expect(mockRedirect).not.toHaveBeenCalled();
    },
  );

  test.each([undefined, Promise.resolve({}), Promise.resolve({ email: '' })])(
    'sends a person without an email to create an account',
    async (searchParams) => {
      render(await VerificationContent({ searchParams }));

      expect(mockRedirect).toHaveBeenCalledWith({
        href: '/register',
        locale: 'en',
      });
      expect(screen.queryByText(/code for/)).not.toBeInTheDocument();
    },
  );
});
