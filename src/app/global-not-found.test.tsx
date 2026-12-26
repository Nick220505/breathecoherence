import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, type Locale } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import GlobalNotFound, { generateMetadata } from './global-not-found';

const { mockHeaders } = vi.hoisted(() => ({ mockHeaders: vi.fn() }));

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next/font/google', () => ({ Inter: () => ({ className: 'inter' }) }));

vi.mock('next/headers', () => ({ headers: mockHeaders }));

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'GlobalNotFound';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

const visitWithLocale = (locale?: string) =>
  mockHeaders.mockResolvedValue(
    new Headers(locale ? { 'x-next-intl-locale': locale } : undefined),
  );

afterEach(cleanup);

describe('GlobalNotFound', () => {
  test.each([
    { requested: 'en', shown: 'en', title: en.GlobalNotFound.title },
    { requested: 'es', shown: 'es', title: es.GlobalNotFound.title },
    { requested: 'fr', shown: 'en', title: en.GlobalNotFound.title },
    { requested: undefined, shown: 'en', title: en.GlobalNotFound.title },
  ])(
    'explains the missing page in $shown when the visit asks for $requested',
    async ({ requested, shown, title }) => {
      visitWithLocale(requested);
      render(await GlobalNotFound(), { container: document });

      expect(document.documentElement).toHaveAttribute('lang', shown);
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
      expect(screen.getByText('404')).toBeInTheDocument();
    },
  );

  test('translates the title and the description of the tab', async () => {
    visitWithLocale('es');

    expect(await generateMetadata()).toEqual({
      title: `${es.GlobalNotFound.title} | Breathe Coherence`,
      description: es.GlobalNotFound.description,
    });
  });
});
