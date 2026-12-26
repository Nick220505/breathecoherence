import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  getOrderConfirmationEmailSubject,
  OrderConfirmationEmail,
} from './order-confirmation-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'EmailLayout' | 'OrderConfirmationEmail';
  }) =>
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

describe('OrderConfirmationEmail', () => {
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
    expect(html).toContain('Sales tax:');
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
    expect(html).toContain('Impuesto de ventas:');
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
