import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import AccountLayout, { metadata } from './layout';

const { sessionQuery } = vi.hoisted(() => ({
  sessionQuery: { current: Promise.resolve() },
}));

vi.mock('./components/account-navigation', () => ({
  AccountNavigation: () => null,
}));
vi.mock('./components/signed-in-only', () => ({
  SignedInOnly: ({ children }: { children: React.ReactNode }) => {
    use(sessionQuery.current);
    return children;
  },
}));

afterEach(cleanup);

describe('AccountLayout', () => {
  test('hides the page until the session is checked', () => {
    sessionQuery.current = new Promise(() => {});

    const { container } = render(<AccountLayout>private page</AccountLayout>);

    expect(screen.queryByText('private page')).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
  });

  test('stays out of the search engines', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});
