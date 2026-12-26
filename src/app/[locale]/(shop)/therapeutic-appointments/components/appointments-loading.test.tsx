import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AppointmentsLoading } from './appointments-loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'AppointmentsLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

vi.mock('./appointment-facts', () => ({ AppointmentFacts: () => null }));

afterEach(cleanup);

describe('AppointmentsLoading', () => {
  test('announces the wait and has the text that customers see next', async () => {
    render(await AppointmentsLoading());

    expect(
      screen.getByRole('status', { name: 'Loading the available hours' }),
    ).toBeVisible();
    expect(screen.getByText(en.AppointmentsContent.description)).toBeVisible();
  });
});
