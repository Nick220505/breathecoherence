import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { LanguageToggle } from './language-toggle';

const { mockReplace, mockUseParams, mockUsePathname } = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  mockUseParams: vi.fn(),
  mockUsePathname: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  usePathname: mockUsePathname,
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('next/navigation', () => ({
  useParams: mockUseParams,
}));

const switchToSpanish = async () => {
  const user = userEvent.setup();
  render(<LanguageToggle />);
  await user.click(screen.getByRole('button', { name: 'toggleLanguage' }));
  await user.click(
    await screen.findByRole('menuitem', { name: 'languages.es.label' }),
  );
};

describe('LanguageToggle', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
  });

  test('keeps the query string of the page', async () => {
    window.history.replaceState(
      null,
      '',
      '/verify?email=ana%2B1%40example.com',
    );
    mockUsePathname.mockReturnValue('/verify');
    mockUseParams.mockReturnValue({});

    await switchToSpanish();

    expect(mockReplace).toHaveBeenCalledWith(
      { pathname: '/verify', query: { email: 'ana+1@example.com' } },
      { locale: 'es' },
    );
  });

  test('keeps the id and the query string of a dynamic page', async () => {
    window.history.replaceState(null, '', '/account/orders/1?guestId=guest-1');
    mockUsePathname.mockReturnValue('/account/orders/[id]');
    mockUseParams.mockReturnValue({ id: '1' });

    await switchToSpanish();

    expect(mockReplace).toHaveBeenCalledWith(
      {
        pathname: '/account/orders/[id]',
        params: { id: '1' },
        query: { guestId: 'guest-1' },
      },
      { locale: 'es' },
    );
  });
});
