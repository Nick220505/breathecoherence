import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ActivityLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ActivityLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

afterEach(() => {
  cleanup();
});

describe('ActivityLoading', () => {
  test('says which page is opening without claiming that there are no changes', async () => {
    render(await ActivityLoading());

    expect(screen.getByText(en.ActivityPage.title)).toBeVisible();
    expect(screen.queryByText(en.ActivityTable.empty)).not.toBeInTheDocument();
  });
});
