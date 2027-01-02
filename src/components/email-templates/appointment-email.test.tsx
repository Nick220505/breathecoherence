import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import type { AppointmentEmailData } from '@/features/appointments/types';
import { routing } from '@/i18n/routing';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  AppointmentEmail,
  getAppointmentEmailSubject,
} from './appointment-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'AppointmentEmail' | 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

describe('AppointmentEmail', () => {
  const appointment = {
    recipientName: 'Jane',
    counterpartyName: 'Alex',
    appointmentDate: '2026-12-15',
    hour: 9,
    previousAppointmentDate: null,
    previousHour: null,
    priceCents: 5_000,
  };
  const variants: Pick<AppointmentEmailData, 'audience' | 'kind'>[] = [
    { audience: 'customer', kind: 'booked' },
    { audience: 'customer', kind: 'cancelled' },
    { audience: 'customer', kind: 'rescheduled' },
    { audience: 'customer', kind: 'reminderToday' },
    { audience: 'customer', kind: 'reminderTomorrow' },
    { audience: 'therapist', kind: 'booked' },
    { audience: 'therapist', kind: 'cancelled' },
    { audience: 'therapist', kind: 'rescheduled' },
  ];

  test.each(variants)(
    'translates the $kind email of the $audience',
    async ({ audience, kind }) => {
      const [englishSubject, spanishSubject] = await Promise.all(
        routing.locales.map((locale) =>
          getAppointmentEmailSubject({
            audience,
            kind,
            counterpartyName: 'Alex',
            locale,
          }),
        ),
      );

      expect(englishSubject).toContain('Alex');
      expect(spanishSubject).toContain('Alex');
      expect(spanishSubject).not.toBe(englishSubject);
      expect(`${englishSubject}${spanishSubject}`).not.toContain(
        'AppointmentEmail.',
      );
    },
  );

  test('shows the reminder of tomorrow in Spanish with the price', async () => {
    const html = await render(
      <AppointmentEmail
        {...appointment}
        audience="customer"
        kind="reminderTomorrow"
        locale="es"
      />,
    );

    expect(html).toContain('lang="es"');
    expect(html).toContain('Hola, Jane:');
    expect(html).toContain('mañana tienes una cita terapéutica');
    expect(html).toContain('martes, 15 de diciembre de 2026, 09:00');
    expect(html).toContain('zona horaria de Florida');
    expect(html).toMatch(/50,00\s\$/);
    expect(html).not.toContain('Horario anterior');
  });

  test('does not offer to change an appointment that was cancelled', async () => {
    const [cancelled, booked] = await Promise.all(
      (['cancelled', 'booked'] as const).map((kind) =>
        render(
          <AppointmentEmail
            {...appointment}
            audience="customer"
            kind={kind}
            locale="es"
          />,
        ),
      ),
    );

    expect(cancelled).not.toContain('Puedes cambiar o cancelar tu cita');
    expect(booked).toContain('Puedes cambiar o cancelar tu cita');
  });

  test('shows the old and new time to the therapist without the price', async () => {
    const html = await render(
      <AppointmentEmail
        {...appointment}
        previousAppointmentDate="2026-12-14"
        previousHour={16}
        audience="therapist"
        kind="rescheduled"
        locale="en"
      />,
    );

    expect(html).toContain('Alex moved their appointment to a new time.');
    expect(html).toContain('Tuesday, December 15, 2026, 09:00');
    expect(html).toContain('Monday, December 14, 2026, 16:00');
    expect(html).not.toContain('$50.00');
  });
});
