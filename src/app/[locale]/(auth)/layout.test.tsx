import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import AuthLayout, { metadata } from './layout';

const { sessionQuery } = vi.hoisted(() => ({
  sessionQuery: new Promise<void>(() => {}),
}));

vi.mock('./components/signed-in-redirect', () => ({
  SignedInRedirect: () => {
    use(sessionQuery);
    return null;
  },
}));

afterEach(cleanup);

describe('AuthLayout', () => {
  test('shows the form without waiting for the session', () => {
    render(<AuthLayout>sign-in form</AuthLayout>);

    expect(screen.getByText('sign-in form')).toBeVisible();
  });

  test('stays out of the search engines', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});
