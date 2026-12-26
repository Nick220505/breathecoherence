import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import TherapeuticAppointmentsPage, { generateMetadata } from './page';

const { scheduleQuery } = vi.hoisted(() => ({
  scheduleQuery: { current: Promise.resolve() },
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'TherapeuticAppointmentsPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale }: { locale: string }) => `/${locale}/appointments`,
}));
vi.mock('./components/appointments-content', () => ({
  AppointmentsContent: () => {
    use(scheduleQuery.current);
    return <p>schedule</p>;
  },
}));
vi.mock('./components/appointments-loading', () => ({
  AppointmentsLoading: () => <p>loading schedule</p>,
}));

afterEach(cleanup);

describe('TherapeuticAppointmentsPage', () => {
  test('shows its title while the schedule is still loading', async () => {
    scheduleQuery.current = new Promise(() => {});

    render(await TherapeuticAppointmentsPage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Therapeutic Appointments',
      }),
    ).toBeVisible();
    expect(screen.getByText('loading schedule')).toBeVisible();
    expect(screen.queryByText('schedule')).not.toBeInTheDocument();
  });

  test('describes the page to the search engines', async () => {
    expect(await generateMetadata()).toMatchObject({
      title: en.TherapeuticAppointmentsPage.title,
      description: en.TherapeuticAppointmentsPage.description,
      alternates: {
        canonical: 'https://www.breathecoherence.com/en/appointments',
      },
    });
  });
});
