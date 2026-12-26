import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import RegisterLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'RegisterLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('RegisterLoading', () => {
  test('says that the form is loading and keeps the way back to the store', async () => {
    render(await RegisterLoading());

    expect(screen.getByText('Loading')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Breathe Coherence' }),
    ).toHaveAttribute('href', '/');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
