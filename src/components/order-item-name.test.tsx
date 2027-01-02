import { cleanup, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import { OrderItemName } from './order-item-name';

const renderName = (props: React.ComponentProps<typeof OrderItemName>) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <OrderItemName {...props} />
    </NextIntlClientProvider>,
  ).container;

afterEach(cleanup);

describe('OrderItemName', () => {
  test('shows only the name of a product without a base', () => {
    const container = renderName({
      item: { productName: 'Copper Pyramid', essenceNames: null, base: null },
    });

    expect(container.textContent).toBe('Copper Pyramid');
  });

  test('adds the base in its own line', () => {
    const container = renderName({
      item: { productName: 'Olive', essenceNames: null, base: 'brandy' },
    });

    expect(container.textContent).toBe('OliveBase: Brandy');
  });

  test('separates the base when everything goes in one line', () => {
    const container = renderName({
      item: { productName: 'Olive', essenceNames: null, base: 'water' },
      isInline: true,
    });

    expect(container.textContent).toBe('Olive · Base: Water');
  });

  test('names a custom blend by its essences, not by its stored name', () => {
    const container = renderName({
      item: {
        productName: 'Stored name',
        essenceNames: ['Olive', 'Aspen'],
        base: 'water',
      },
      isInline: true,
    });

    expect(container.textContent).toBe(
      'Custom Blend (Olive, Aspen) · Base: Water',
    );
  });
});
