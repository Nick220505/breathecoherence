import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { VerificationLoading } from './verification-loading';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('VerificationLoading', () => {
  test('announces that the page is loading', async () => {
    render(await VerificationLoading());

    expect(screen.getByRole('status', { name: 'loading' })).toBeInTheDocument();
  });

  test('renders centered container', async () => {
    const { container } = render(await VerificationLoading());

    const div = container.querySelector('div');
    expect(div).toHaveClass(
      'flex',
      'min-h-screen',
      'items-center',
      'justify-center',
    );
  });
});
