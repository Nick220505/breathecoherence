import { cleanup, render, screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { Providers } from './index';

vi.mock('next-intl', async (importOriginal) => {
  const nextIntl = await importOriginal<typeof import('next-intl')>();

  return {
    ...nextIntl,
    NextIntlClientProvider: (
      props: Omit<
        React.ComponentProps<typeof nextIntl.NextIntlClientProvider>,
        'locale'
      >,
    ) => <nextIntl.NextIntlClientProvider {...props} locale="en" />,
  };
});

vi.mock('next-intl/server', () => ({ getMessages: () => Promise.resolve(en) }));

const DialogContent = () => {
  const t = useTranslations('DialogContent');
  const { theme } = useTheme();

  return (
    <>
      <button type="button">{t('close')}</button>
      <p>Theme: {theme}</p>
    </>
  );
};

const LocaleLayout = () => {
  const t = useTranslations('LocaleLayout');
  return <p>{t.has('title') ? 'sent to the browser' : 'kept on the server'}</p>;
};

const renderInProviders = async (children: React.ReactNode) =>
  render(await Providers({ children }));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('class');
});

describe('Providers', () => {
  test('gives the page its texts and follows the theme of the device', async () => {
    await renderInProviders(<DialogContent />);

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.getByText('Theme: system')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('dark');
  });

  test('does not send the texts that only the server uses', async () => {
    await renderInProviders(<LocaleLayout />);

    expect(screen.getByText('kept on the server')).toBeInTheDocument();
  });
});
