import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import type { AppointmentEmailData } from '@/features/appointments/types';
import type { VerificationCodePurpose } from '@/features/auth/types';
import { routing } from '@/i18n/routing';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  AccountExistsEmail,
  getAccountExistsEmailSubject,
} from './account-exists-email';
import {
  AppointmentEmail,
  getAppointmentEmailSubject,
} from './appointment-email';
import {
  getOrderConfirmationEmailSubject,
  OrderConfirmationEmail,
} from './order-confirmation-email';
import {
  getVerificationEmailSubject,
  VerificationEmail,
} from './verification-email';

interface TranslationOptions {
  locale: Locale;
  namespace:
    | 'AccountExistsEmail'
    | 'AppointmentEmail'
    | 'EmailLayout'
    | 'OrderConfirmationEmail'
    | 'VerificationEmail';
}

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({ locale, namespace }: TranslationOptions) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

const order: Omit<
  React.ComponentProps<typeof OrderConfirmationEmail>,
  'locale'
> = {
  orderId: 'order-1',
  customerName: 'Jane',
  items: [
    {
      productName: 'Rose Quartz',
      essenceNames: null,
      base: null,
      priceCents: 1_250,
      quantity: 2,
    },
    {
      productName: 'Custom Blend (Olive, Aspen)',
      essenceNames: ['Olive', 'Aspen'],
      base: 'water',
      priceCents: 2_500,
      quantity: 1,
    },
  ],
  totalCents: 5_300,
  shippingAddress: {
    address: '123 Main St',
    city: 'Austin',
    state: 'TX',
    zipCode: '78701',
  },
};

const purposes: VerificationCodePurpose[] = [
  'sign-in',
  'email-verification',
  'forget-password',
  'change-email',
];

describe('order confirmation email', () => {
  test('renders a complete English document', async () => {
    const html = await render(
      <OrderConfirmationEmail {...order} locale="en" />,
    );

    expect(html).toContain('lang="en"');
    expect(html).toContain('Dear Jane,');
    expect(html).toContain('Rose Quartz');
    expect(html).toContain('$50.00');
    expect(html).toContain('$3.00');
    expect(html).toContain('$53.00');
    expect(html).toContain('Florida sales tax (6%)');
    expect(html).toContain('Custom Blend (Olive, Aspen)');
    expect(html).toContain('Base: Water');
    expect(html).toContain('123 Main St');
    expect(html).toContain('Shipping Address:');
    expect(html).toContain('is being processed');
    expect(html).toContain('All rights reserved.');
    expect(html).not.toMatch(/\d(rem)/);
    expect(await getOrderConfirmationEmailSubject('order-1', 'en')).toBe(
      'Order Confirmation #order-1',
    );
  });

  test('renders a complete Spanish document', async () => {
    const html = await render(
      <OrderConfirmationEmail {...order} locale="es" />,
    );

    expect(html).toContain('lang="es"');
    expect(html).not.toContain('lang="en"');
    expect(html).toContain('Hola, Jane:');
    expect(html).toContain('Rose Quartz');
    expect(html).toMatch(/50,00\s\$/);
    expect(html).toMatch(/3,00\s\$/);
    expect(html).toMatch(/53,00\s\$/);
    expect(html).toContain('Impuesto de ventas de Florida (6%)');
    expect(html).toContain('Mezcla Personalizada (Olive, Aspen)');
    expect(html).toContain('Base: Agua');
    expect(html).toContain('Dirección de envío:');
    expect(html).toContain('lo estamos procesando');
    expect(html).toContain('Todos los derechos reservados.');
    expect(html).not.toMatch(/Order|Thank you|Price|rights reserved/);
    expect(await getOrderConfirmationEmailSubject('order-1', 'es')).toBe(
      'Confirmación del pedido #order-1',
    );
  });

  test.each<[Locale, string, string, string]>([
    ['en', 'Your items are reserved', 'Contact Address:', 'Shipping Address:'],
    [
      'es',
      'Tus productos están reservados',
      'Dirección de contacto:',
      'Dirección de envío:',
    ],
  ])(
    'tells the customer in %s that a physical order is paid on collection',
    async (locale, reserved, contactAddress, shippingAddress) => {
      const html = await render(
        <OrderConfirmationEmail
          {...order}
          paymentMethod="PHYSICAL"
          locale={locale}
        />,
      );

      expect(html).toContain(reserved);
      expect(html).toContain(contactAddress);
      expect(html).not.toContain(shippingAddress);
    },
  );

  test.each<[Locale, string]>([
    ['en', 'We hold them until Jan 6, 2027.'],
    ['es', 'Los reservamos hasta el 6 ene 2027.'],
  ])('says in %s until when the order is held', async (locale, deadline) => {
    const html = await render(
      <OrderConfirmationEmail
        {...order}
        paymentMethod="PHYSICAL"
        reservedUntil="2027-01-06"
        locale={locale}
      />,
    );

    expect(html).toContain(deadline);
  });

  test.each<[Locale, string]>([
    ['en', 'Dear customer,'],
    ['es', 'Hola:'],
  ])('greets an unnamed customer in %s', async (locale, greeting) => {
    const html = await render(
      <OrderConfirmationEmail
        {...order}
        customerName={undefined}
        locale={locale}
      />,
    );

    expect(html).toContain(greeting);
  });
});

describe('verification email', () => {
  test.each(purposes)('translates the %s email', async (purpose) => {
    const [english, spanish] = await Promise.all(
      routing.locales.map((locale) =>
        render(
          <VerificationEmail
            verificationCode="123456"
            companyName="Breathe Coherence"
            purpose={purpose}
            locale={locale}
          />,
        ),
      ),
    );

    expect(english).toContain('lang="en"');
    expect(english).toContain('123456');
    expect(english).toContain('This code will expire in 30 minutes.');
    expect(spanish).toContain('lang="es"');
    expect(spanish).not.toContain('lang="en"');
    expect(spanish).toContain('123456');
    expect(spanish).toContain('Este código vence en 30 minutos.');
    expect(spanish).not.toMatch(/following code|VerificationEmail\./);
    expect(await getVerificationEmailSubject(purpose, 'es')).not.toBe(
      await getVerificationEmailSubject(purpose, 'en'),
    );
  });

  test('uses the text for its purpose', async () => {
    expect(await getVerificationEmailSubject('forget-password', 'en')).toBe(
      'Reset your password',
    );
    expect(await getVerificationEmailSubject('forget-password', 'es')).toBe(
      'Restablece tu contraseña',
    );
  });
});

describe('appointment email', () => {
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

describe('account exists email', () => {
  test.each<[Locale, string, string, string]>([
    ['en', 'You already have an account', 'Sign in', 'Reset password'],
    ['es', 'Ya tienes una cuenta', 'Iniciar sesión', 'Restablecer contraseña'],
  ])(
    'tells the person in %s how to sign in',
    async (locale, heading, login, resetPassword) => {
      const html = await render(
        <AccountExistsEmail
          companyName="Breathe Coherence"
          loginUrl="https://example.com/login"
          resetPasswordUrl="https://example.com/forgot-password"
          locale={locale}
        />,
      );

      expect(html).toContain(heading);
      expect(html).toContain(login);
      expect(html).toContain('href="https://example.com/login"');
      expect(html).toContain(resetPassword);
      expect(html).toContain('href="https://example.com/forgot-password"');
      expect(
        await getAccountExistsEmailSubject('Breathe Coherence', locale),
      ).toContain('Breathe Coherence');
    },
  );
});
