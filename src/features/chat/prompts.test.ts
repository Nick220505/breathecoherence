import { describe, expect, test } from 'vitest';

import { createSystemPrompt } from './prompts';

describe('createSystemPrompt', () => {
  test('provides appointment, cash payment, and physical location details', () => {
    const systemPrompt = createSystemPrompt([]);

    expect(systemPrompt).toContain('7:00 to 18:00 Eastern Time (Florida)');
    expect(systemPrompt).toContain('therapeutic appointments with a therapist');
    expect(systemPrompt).toContain('$50.00 USD');
    expect(systemPrompt).toContain('paid in cash at the appointment');
  });

  test('instructs the assistant not to invent openings or undocumented services', () => {
    const systemPrompt = createSystemPrompt([]);

    expect(systemPrompt).toContain('Availability is a snapshot');
    expect(systemPrompt).toContain(
      'Do not invent additional services, appointment details, or business policies',
    );
  });

  test('includes live appointment openings and authenticated customer orders', () => {
    const systemPrompt = createSystemPrompt([], 'en', {
      availableAppointments: [
        {
          therapistId: 'therapist-1',
          therapistName: 'Alex',
          appointmentDate: '2026-12-21',
          hour: 10,
        },
      ],
      customerOrders: [
        {
          id: 'order-1',
          status: 'SHIPPED',
          paymentMethod: 'CARD',
          createdAt: '2026-12-01T12:00:00.000Z',
        },
      ],
      isAuthenticatedCustomer: true,
    });

    expect(systemPrompt).toContain('2026-12-21');
    expect(systemPrompt).toContain('order-1');
    expect(systemPrompt).toContain('SHIPPED');
    expect(systemPrompt).toContain(
      'Only disclose these statuses to that signed-in customer',
    );
  });

  test('asks anonymous visitors to sign in before looking up order status', () => {
    const systemPrompt = createSystemPrompt([]);

    expect(systemPrompt).toContain('Ask them to sign in');
  });

  test('HU5.1 includes current catalog products and prices for recommendations', () => {
    const systemPrompt = createSystemPrompt([
      {
        id: 'product-1',
        name: 'Rose Quartz Pendant',
        priceCents: 2_500,
        imageBase64: null,
        category: { name: 'Sacred Geometry' },
      },
    ]);

    expect(systemPrompt).toContain('"name":"Rose Quartz Pendant"');
    expect(systemPrompt).toContain('"price":"$25.00"');
    expect(systemPrompt).toContain('"category":{"name":"Sacred Geometry"}');
  });
});
