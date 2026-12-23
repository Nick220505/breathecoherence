import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import type { VerificationCodePurpose } from '@/features/auth/types';
import { routing } from '@/i18n/routing';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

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
  namespace: 'EmailLayout' | 'OrderConfirmationEmail' | 'VerificationEmail';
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

const order = {
  orderId: 'order-1',
  customerName: 'Jane',
  items: [{ name: 'Rose Quartz', priceCents: 2_500, quantity: 2 }],
  totalCents: 5_350,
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
    expect(html).toContain('$53.50');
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
    expect(html).toMatch(/53,50\s\$/);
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
