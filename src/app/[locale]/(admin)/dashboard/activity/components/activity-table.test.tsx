import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import {
  activityActionEnum,
  type ActivityLog,
} from '@/features/activity/schema';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { ActivityTable } from './activity-table';

const buildEntry = (overrides: Partial<ActivityLog>): ActivityLog => ({
  id: crypto.randomUUID(),
  action: 'ORDER_STATUS_CHANGED',
  staffId: 'staff-1',
  staffName: 'Ana',
  entityId: 'abcdefgh-1234',
  entityName: null,
  previousValue: null,
  newValue: null,
  createdAt: new Date('2026-12-24T15:00:00Z'),
  ...overrides,
});

const renderTable = (entries: ActivityLog[], locale: 'en' | 'es' = 'en') =>
  render(
    <NextIntlClientProvider locale={locale} messages={{ en, es }[locale]}>
      <ActivityTable entries={entries} />
    </NextIntlClientProvider>,
  );

const getCells = () =>
  screen
    .getAllByRole('cell')
    .slice(1)
    .map(({ textContent }) => textContent);

describe('ActivityTable', () => {
  afterEach(cleanup);

  test.each<{ entry: Partial<ActivityLog>; cells: string[] }>([
    {
      entry: { previousValue: 'PAID', newValue: 'SHIPPED' },
      cells: ['Ana', 'Order status', 'Order #abcdefgh', 'Paid', 'Shipped'],
    },
    {
      entry: {
        action: 'PRODUCT_PRICE_CHANGED',
        entityName: 'Seed of Life',
        previousValue: '2000',
        newValue: '2550',
      },
      cells: ['Ana', 'Price', 'Seed of Life', '$20.00', '$25.50'],
    },
    {
      entry: {
        action: 'PRODUCT_STOCK_CHANGED',
        entityName: 'Seed of Life',
        previousValue: '1',
        newValue: '0',
      },
      cells: ['Ana', 'Stock', 'Seed of Life', '1 unit', '0 units'],
    },
    {
      entry: {
        action: 'USER_ROLE_CHANGED',
        entityName: 'Camila',
        newValue: 'ADMIN',
      },
      cells: ['Ana', 'Role', 'Camila', '-', 'Admin'],
    },
    {
      entry: {
        action: 'USER_DELETED',
        entityName: 'Camila',
        previousValue: 'THERAPIST',
      },
      cells: ['Ana', 'Account deleted', 'Camila', 'Therapist', '-'],
    },
    {
      entry: { action: 'USER_DELETED', previousValue: 'USER' },
      cells: ['Ana', 'Account deleted', 'Account #abcdefgh', 'Customer', '-'],
    },
    {
      entry: { action: 'USER_SUSPENDED', entityName: 'Camila' },
      cells: ['Ana', 'Account suspended', 'Camila', '-', '-'],
    },
    {
      entry: {
        action: 'USER_EMAIL_CHANGED',
        entityName: 'Camila',
        previousValue: 'old@example.com',
        newValue: 'new@example.com',
      },
      cells: [
        'Ana',
        'Account email',
        'Camila',
        'old@example.com',
        'new@example.com',
      ],
    },
    {
      entry: { action: 'USER_REACTIVATED' },
      cells: ['Ana', 'Account reactivated', 'Account #abcdefgh', '-', '-'],
    },
  ])('describes $cells', ({ entry, cells }) => {
    renderTable([buildEntry(entry)]);

    expect(getCells()).toEqual(cells);
  });

  test.each(activityActionEnum.enumValues)('has a text for %s', (action) => {
    expect(en.ActivityTable.actions).toHaveProperty(action);
    expect(es.ActivityTable.actions).toHaveProperty(action);
  });

  test('says when there is nothing', () => {
    renderTable([], 'es');

    expect(screen.getByText(es.ActivityTable.empty)).toBeInTheDocument();
  });
});
