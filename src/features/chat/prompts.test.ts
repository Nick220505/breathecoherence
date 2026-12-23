import { describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import { createSystemPrompt } from './prompts';
import type { ChatContext } from './types';

const buildContext = (overrides: Partial<ChatContext> = {}): ChatContext => ({
  locale: 'en',
  now: new Date('2026-12-23T19:05:00.000Z'),
  products: [],
  availableAppointments: [],
  isAuthenticatedCustomer: false,
  customerOrders: null,
  ...overrides,
});

const product: ChatContext['products'][number] = {
  id: 'product-1',
  name: 'Rose Quartz Pendant',
  description: 'Opens the heart.',
  priceCents: 2_500,
  stock: 4,
  category: {
    id: 'category-1',
    name: 'Geometría Sagrada',
    defaultName: 'Sacred Geometry',
    slug: 'sacred-geometry',
    description: 'Shapes',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
};

const order: NonNullable<ChatContext['customerOrders']>['latest'][number] = {
  id: '1a2b3c4d-0000-0000-0000-000000000000',
  status: 'SHIPPED',
  paymentMethod: 'CARD',
  paidWithoutStockAt: null,
  createdAt: new Date('2026-12-23T01:00:00.000Z'),
};

describe('createSystemPrompt', () => {
  describe('date and time', () => {
    test('gives the current date, weekday and time in Florida', () => {
      const systemPrompt = createSystemPrompt(buildContext());

      expect(systemPrompt).toContain(
        'It is now Wednesday 2026-12-23, 14:05, in Florida',
      );
      expect(systemPrompt).toContain(
        'Tomorrow ("mañana") is Thursday 2026-12-24',
      );
      expect(systemPrompt).toContain('This week ends on Sunday 2026-12-27');
      expect(systemPrompt).toContain(
        'Next week goes from Monday 2026-12-28 to Sunday 2027-01-03',
      );
    });

    test('uses the Florida day when it is already tomorrow in UTC', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({ now: new Date('2026-12-28T03:30:00.000Z') }),
      );

      expect(systemPrompt).toContain('It is now Sunday 2026-12-27, 22:30');
      expect(systemPrompt).toContain(
        'Next week goes from Monday 2026-12-28 to Sunday 2027-01-03',
      );
    });
  });

  describe('language', () => {
    test.each([
      { locale: 'es', language: 'Spanish' },
      { locale: 'en', language: 'English' },
    ] as const)(
      'falls back to $language on the $locale site',
      ({ locale, language }) => {
        const systemPrompt = createSystemPrompt(buildContext({ locale }));

        expect(systemPrompt).toContain(
          "Answer in the language of the customer's latest message",
        );
        expect(systemPrompt).toContain(
          `answer in ${language}, the language of the site`,
        );
      },
    );
  });

  describe('business information', () => {
    test('describes the custom blend, the appointments and the physical store', () => {
      const systemPrompt = createSystemPrompt(buildContext());

      expect(systemPrompt).toContain(
        'chooses 2 to 7 flower essences and a brandy or water base. It costs $19.99 USD',
      );
      expect(systemPrompt).toContain(
        'each one lasts one hour and costs $50.00 USD, paid in cash on the day of the appointment',
      );
      expect(systemPrompt).toContain(
        'from Monday to Friday between 7:00 and 17:00, and the last one starts at 16:00',
      );
      expect(systemPrompt).toContain(
        'Physical store: customer service hours are 7:00 to 18:00',
      );
      expect(systemPrompt).toContain('Never invent products, prices, stock');
    });

    test('names the pages and buttons as the site shows them', () => {
      const systemPrompt = createSystemPrompt(buildContext({ locale: 'es' }));

      expect(systemPrompt).toContain('"Crea Tu Mezcla Personalizada"');
      expect(systemPrompt).toContain('"Citas Terapéuticas"');
      expect(systemPrompt).toContain('"Solicitar devolución o cambio"');
      expect(systemPrompt).toContain(
        'the full description is on its product page',
      );
    });
  });

  describe('appointment openings', () => {
    test('says up to which date the openings are known', () => {
      const systemPrompt = createSystemPrompt(buildContext());

      expect(systemPrompt).toContain(
        'The list covers the days up to Tuesday 2027-01-19.',
      );
      expect(systemPrompt).toContain('You cannot see later dates.');
    });

    test('groups the openings by therapist and day with the weekday', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({
          availableAppointments: [
            {
              therapistId: 'therapist-1',
              therapistName: 'Alex',
              appointmentDate: '2026-12-28',
              hour: 9,
            },
            {
              therapistId: 'therapist-2',
              therapistName: 'Sofía',
              appointmentDate: '2026-12-28',
              hour: 11,
            },
            {
              therapistId: 'therapist-1',
              therapistName: 'Alex',
              appointmentDate: '2026-12-28',
              hour: 10,
            },
          ],
        }),
      );

      expect(systemPrompt).toContain(
        'Therapist Alex:\n- Monday 2026-12-28: 9:00, 10:00\nTherapist Sofía:\n- Monday 2026-12-28: 11:00',
      );
    });

    test('says when there are no openings and when they could not be loaded', () => {
      expect(createSystemPrompt(buildContext())).toContain(
        'There are no openings in the next four weeks',
      );
      expect(
        createSystemPrompt(buildContext({ availableAppointments: null })),
      ).toContain('The openings could not be loaded');
    });
  });

  describe('customer orders', () => {
    test('gives the date in Florida time and the status in both languages', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({
          locale: 'es',
          isAuthenticatedCustomer: true,
          customerOrders: { latest: [order], hasOlderOrders: false },
        }),
      );

      expect(systemPrompt).toContain(
        '- Order #1a2b3c4d, placed on 22 dic 2026: "Enviado" in Spanish, "Shipped" in English (the order was shipped).',
      );
      expect(systemPrompt).toContain('These are all the orders');
    });

    test('tells reserved, unpaid and paid orders without stock apart', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({
          isAuthenticatedCustomer: true,
          customerOrders: {
            latest: [
              { ...order, status: 'PENDING', paymentMethod: 'PHYSICAL' },
              { ...order, status: 'PENDING', paymentMethod: 'CARD' },
              {
                ...order,
                status: 'PENDING',
                paidWithoutStockAt: new Date('2026-12-23T01:05:00.000Z'),
              },
            ],
            hasOlderOrders: false,
          },
        }),
      );

      expect(systemPrompt).toContain(
        '"Pending" in English (the products are reserved',
      );
      expect(systemPrompt).toContain(
        `"${en.OrderStateBadge.paymentIncomplete}" in English (the online payment was not completed)`,
      );
      expect(systemPrompt).toContain(
        `"${en.OrderStateBadge.paidWithoutStock}" in English (the payment was received but the products ran out`,
      );
    });

    test('points to the orders page when there are older orders', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({
          locale: 'es',
          isAuthenticatedCustomer: true,
          customerOrders: { latest: [order], hasOlderOrders: true },
        }),
      );

      expect(systemPrompt).toContain('The customer has older ones');
      expect(systemPrompt).toContain(
        'point to "Pedidos" in the user menu, which shows every order',
      );
    });

    test('distinguishes visitors, failed lookups and customers without orders', () => {
      expect(createSystemPrompt(buildContext())).toContain(
        'The customer is not signed in. Ask them to sign in ("Sign In" in the user menu)',
      );
      expect(
        createSystemPrompt(buildContext({ isAuthenticatedCustomer: true })),
      ).toContain('customer order lookup failed');
      expect(
        createSystemPrompt(
          buildContext({
            isAuthenticatedCustomer: true,
            customerOrders: { latest: [], hasOlderOrders: false },
          }),
        ),
      ).toContain('has no orders yet');
    });
  });

  describe('catalog', () => {
    test('gives id, name, category, price, stock and description of each product', () => {
      const systemPrompt = createSystemPrompt(
        buildContext({
          products: [
            product,
            { ...product, id: 'product-2', stock: 0, category: null },
          ],
        }),
      );

      expect(systemPrompt).toContain(
        '{"id":"product-1","name":"Rose Quartz Pendant","category":"Geometría Sagrada","price":"$25.00","stock":"in stock (4 units)","description":"Opens the heart."}',
      );
      expect(systemPrompt).toContain(
        '{"id":"product-2","name":"Rose Quartz Pendant","price":"$25.00","stock":"sold out"',
      );
    });

    test('keeps the prompt small with a hundred products and long descriptions', () => {
      const products = Array.from({ length: 100 }, (_, index) => ({
        ...product,
        id: crypto.randomUUID(),
        name: `Product ${index}`,
        description: 'long text '.repeat(500),
      }));

      const systemPrompt = createSystemPrompt(buildContext({ products }));

      expect(systemPrompt).toContain('"name":"Product 99"');
      expect(systemPrompt.length).toBeLessThan(60_000);
    });

    test('lets the assistant state price, stock and use, and prefer products in stock', () => {
      const systemPrompt = createSystemPrompt(buildContext());

      expect(systemPrompt).toContain(
        'tell them its price, its stock and what it is for',
      );
      expect(systemPrompt).toContain('Prefer products in stock');
    });
  });
});
