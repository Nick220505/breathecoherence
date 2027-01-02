import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import VerifyPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'VerifyPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('./components/verification-content', () => ({
  VerificationContent: ({
    searchParams,
  }: {
    searchParams: Promise<{ email: string }>;
  }) => <p>code for {use(searchParams).email}</p>,
}));
vi.mock('./components/verification-loading', () => ({
  VerificationLoading: () => <p>loading</p>,
}));

afterEach(cleanup);

describe('VerifyPage', () => {
  test('shows that it is loading until the address is read', () => {
    render(
      <VerifyPage
        params={Promise.resolve({ locale: 'en' })}
        searchParams={new Promise(() => {})}
      />,
    );

    expect(screen.getByText('loading')).toBeVisible();
    expect(screen.queryByText(/code for/)).not.toBeInTheDocument();
  });

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Verify Your Email' });
  });
});
