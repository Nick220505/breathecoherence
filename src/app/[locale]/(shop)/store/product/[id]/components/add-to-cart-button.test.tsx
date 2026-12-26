import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AddToCartButton } from './add-to-cart-button';

afterEach(() => {
  cleanup();
});

describe('AddToCartButton', () => {
  test.each([
    {
      name: 'Add to Cart',
      isOutOfStock: false,
      canAddMore: true,
      disabled: false,
      clicks: 1,
    },
    {
      name: 'Add to Cart',
      isOutOfStock: false,
      canAddMore: true,
      disabled: true,
      clicks: 0,
    },
    {
      name: 'Out of stock',
      isOutOfStock: true,
      canAddMore: false,
      disabled: false,
      clicks: 0,
    },
    {
      name: 'Maximum quantity reached',
      isOutOfStock: false,
      canAddMore: false,
      disabled: false,
      clicks: 0,
    },
  ])(
    'says "$name" and adds $clicks (disabled: $disabled)',
    async ({ name, clicks, ...props }) => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <AddToCartButton {...props} onClick={onClick} />
        </NextIntlClientProvider>,
      );

      await user.click(screen.getByRole('button', { name }));

      expect(onClick).toHaveBeenCalledTimes(clicks);
    },
  );
});
