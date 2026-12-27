import { cleanup, render, screen, within } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import LocaleLayout, { generateMetadata, generateStaticParams } from './layout';

vi.mock('@/lib/fonts', () => ({ fontClassName: 'fonts' }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('es'),
  getTranslations: (namespace: 'LocaleLayout') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: vi.fn(),
  usePathname: () => '/store',
}));

vi.mock('@/components/providers', () => ({
  Providers: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="providers">{children}</div>
  ),
}));
vi.mock('@/components/ui/sonner', () => ({
  Toaster: () => <p>Toasts</p>,
}));
vi.mock('./components/header', () => ({ Header: () => <header>Menu</header> }));
vi.mock('./components/footer', () => ({
  Footer: () => <footer>Contact</footer>,
}));
vi.mock('./components/chat-bot', () => ({ ChatBot: () => <p>Chat</p> }));

afterEach(cleanup);

describe('LocaleLayout', () => {
  test('puts the page between the header and the footer in the language of the visitor', async () => {
    render(await LocaleLayout({ children: <h1>Store</h1> }), {
      container: document,
    });

    expect(document.documentElement).toHaveAttribute('lang', 'es');
    expect(document.body).toHaveClass('fonts');
    expect(screen.getByRole('banner')).toHaveTextContent('Menu');
    expect(
      within(screen.getByRole('main')).getByRole('heading', { name: 'Store' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Contact');
  });

  test('gives the toasts and the chat access to the providers', async () => {
    render(await LocaleLayout({ children: null }), { container: document });

    const providers = within(screen.getByTestId('providers'));
    expect(providers.getByText('Toasts')).toBeInTheDocument();
    expect(providers.getByText('Chat')).toBeInTheDocument();
  });

  test('builds every language ahead of time', () => {
    expect(generateStaticParams()).toEqual([
      { locale: 'en' },
      { locale: 'es' },
    ]);
  });

  test('adds the name of the shop to the title of every page', async () => {
    expect(await generateMetadata()).toMatchObject({
      metadataBase: new URL('https://www.breathecoherence.com'),
      title: {
        template: '%s | Breathe Coherence',
        default: en.LocaleLayout.title,
      },
      description: en.LocaleLayout.description,
      openGraph: { siteName: 'Breathe Coherence' },
    });
  });
});
