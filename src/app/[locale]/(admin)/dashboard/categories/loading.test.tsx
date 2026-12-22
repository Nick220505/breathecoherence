import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import CategoriesLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));

afterEach(() => {
  cleanup();
});

describe('CategoriesLoading', () => {
  test('shows only what every staff role can see', async () => {
    render(await CategoriesLoading());

    expect(
      screen.getByRole('columnheader', { name: 'updatedAt' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('columnheader', { name: 'actions' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
