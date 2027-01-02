import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import CustomBlendLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'CustomBlendLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(() => {
  cleanup();
});

describe('CustomBlendLoading', () => {
  test('announces that the page is loading', async () => {
    render(await CustomBlendLoading());

    expect(screen.getByRole('status', { name: 'Loading' })).toBeVisible();
  });
});
