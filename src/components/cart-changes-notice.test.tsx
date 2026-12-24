import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { CartChangesNotice } from './cart-changes-notice';

const mockUseCart = vi.hoisted(() => vi.fn());

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: mockUseCart,
}));

const mockDismissCartChanges = vi.fn();

const renderNotice = (
  locale: 'en' | 'es',
  quantity: number,
  onDismiss?: () => void,
) => {
  mockUseCart.mockReturnValue({
    cartChanges: [
      {
        lineId: 'line-1',
        kind: 'REDUCED',
        name: 'Olive',
        base: 'water',
        quantity,
        priceCents: 2_000,
      },
    ],
    dismissCartChanges: mockDismissCartChanges,
  });
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === 'es' ? es : en}
      timeZone="America/New_York"
    >
      <CartChangesNotice onDismiss={onDismiss} />
    </NextIntlClientProvider>,
  );
};

afterEach(cleanup);

describe('CartChangesNotice', () => {
  test.each([
    {
      locale: 'es' as const,
      quantity: 1,
      text: 'Ahora solo hay 1 disponible de Olive · Base: Agua. Ajustamos la cantidad.',
    },
    {
      locale: 'es' as const,
      quantity: 2,
      text: 'Ahora solo hay 2 disponibles de Olive · Base: Agua. Ajustamos la cantidad.',
    },
    {
      locale: 'en' as const,
      quantity: 1,
      text: 'Only 1 of Olive · Base: Water is available now. We updated the quantity.',
    },
    {
      locale: 'en' as const,
      quantity: 2,
      text: 'Only 2 of Olive · Base: Water are available now. We updated the quantity.',
    },
  ])(
    'names the item in one sentence in $locale for $quantity',
    ({ locale, quantity, text }) => {
      renderNotice(locale, quantity);

      expect(screen.getByRole('listitem')).toHaveTextContent(text);
    },
  );

  test('tells the page that the changes were accepted', async () => {
    const onDismiss = vi.fn();
    renderNotice('en', 1, onDismiss);

    await userEvent.click(screen.getByRole('button'));

    expect(mockDismissCartChanges).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
