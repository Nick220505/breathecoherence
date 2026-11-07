import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { UserMenu } from './user-menu';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({ data: null }),
    signOut: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

describe('UserMenu', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders user menu button', () => {
    render(<UserMenu />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});
