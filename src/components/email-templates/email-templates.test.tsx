import { render } from 'react-email';
import { describe, expect, test } from 'vitest';

import { OrderConfirmationEmail } from './order-confirmation-email';
import { VerificationEmail } from './verification-email';

describe('email templates', () => {
  test('renders the order confirmation as a complete HTML document', async () => {
    const html = await render(
      <OrderConfirmationEmail
        orderId="order-1"
        customerName="Jane"
        items={[{ name: 'Rose Quartz', priceCents: 2_500, quantity: 2 }]}
        totalCents={5_350}
        shippingAddress={{
          address: '123 Main St',
          city: 'Austin',
          state: 'TX',
          zipCode: '78701',
        }}
      />,
    );

    expect(html).toContain('<html');
    expect(html).toContain('Rose Quartz');
    expect(html).toContain('$50.00');
    expect(html).toContain('$53.50');
    expect(html).toContain('123 Main St');
    expect(html).toContain('Shipping Address:');
    expect(html).toContain('is being processed');
    expect(html).not.toMatch(/\d(rem)/);
  });

  test('tells the customer that a physical order is paid on collection', async () => {
    const html = await render(
      <OrderConfirmationEmail
        orderId="order-1"
        customerName="Jane"
        items={[{ name: 'Rose Quartz', priceCents: 2_500, quantity: 2 }]}
        totalCents={5_350}
        paymentMethod="PHYSICAL"
        shippingAddress={{
          address: '123 Main St',
          city: 'Austin',
          state: 'TX',
          zipCode: '78701',
        }}
      />,
    );

    expect(html).toContain('Your items are reserved');
    expect(html).toContain('Contact Address:');
    expect(html).not.toContain('Shipping Address:');
    expect(html).not.toContain('is being processed');
  });

  test('renders the verification code with the text for its purpose', async () => {
    const html = await render(
      <VerificationEmail
        verificationCode="123456"
        companyName="Breathe Coherence"
        purpose="forget-password"
      />,
    );

    expect(html).toContain('123456');
    expect(html).toContain('Reset your password');
  });
});
