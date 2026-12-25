import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { ProductWithCategory } from '@/features/products/types';
import es from '@/messages/es.json';

import { CustomBlendForm } from './custom-blend-form';

const { mockAddToCart, mockCanAddToCart } = vi.hoisted(() => ({
  mockAddToCart: vi.fn(),
  mockCanAddToCart: vi.fn(),
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({
    addToCart: mockAddToCart,
    canAddToCart: mockCanAddToCart,
  }),
}));

vi.mock('next/image', () => ({ default: () => null }));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const buildEssence = (
  id: string,
  name: string,
  stock: number,
): ProductWithCategory => ({
  id,
  name,
  description: '',
  categoryId: 'category-1',
  priceCents: 1_000,
  stock,
  minStock: 5,
  isActive: true,
  imageUrl: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  category: {
    id: 'category-1',
    name: 'Esencia Floral',
    description: '',
    slug: 'flower-essence',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
});

const essences = [
  buildEssence('olive', 'Olivo', 5),
  buildEssence('aspen', 'Álamo', 5),
  buildEssence('beech', 'Haya', 0),
];

const renderForm = (flowerEssences = essences) => {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <CustomBlendForm flowerEssences={flowerEssences} />
    </NextIntlClientProvider>,
  );
  return userEvent.setup({ pointerEventsCheck: 0 });
};

const choose = async (
  user: ReturnType<typeof userEvent.setup>,
  field: RegExp,
  option: string,
) => {
  await user.click(screen.getByRole('combobox', { name: field }));
  await user.click(await screen.findByRole('option', { name: option }));
};

const getAddButton = () =>
  screen.getByRole('button', {
    name: 'Agregar Mezcla Personalizada al Carrito',
  });

describe('CustomBlendForm', () => {
  beforeEach(() => {
    mockCanAddToCart.mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('adds a blend with its base and its essences', async () => {
    const user = renderForm();
    expect(
      screen.getByRole('combobox', { name: /Elige Tu Base/ }),
    ).toHaveTextContent('Selecciona una base');
    expect(getAddButton()).toBeDisabled();

    await choose(user, /Elige Tu Base/, 'Agua');
    await choose(user, /Esencia 1/, 'Olivo');
    await choose(user, /Esencia 2/, 'Álamo');
    await user.click(getAddButton());

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        name: 'Mezcla Personalizada (Olivo, Álamo)',
        customBlend: {
          base: 'water',
          essenceIds: ['olive', 'aspen'],
          essences: [
            { id: 'olive', name: 'Olivo', stock: 5 },
            { id: 'aspen', name: 'Álamo', stock: 5 },
          ],
        },
      }),
    );
  });

  test('does not let the customer choose an essence without stock', async () => {
    const user = renderForm();

    await user.click(screen.getByRole('combobox', { name: /Esencia 1/ }));

    expect(
      await screen.findByRole('option', { name: 'Haya (Sin stock)' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  test('clears an optional essence', async () => {
    const user = renderForm();
    const optionalEssence = screen.getByRole('combobox', { name: /Esencia 3/ });

    await choose(user, /Esencia 3/, 'Olivo');
    expect(optionalEssence).toHaveTextContent('Olivo');
    await choose(user, /Esencia 3/, 'Ninguna (opcional)');

    expect(optionalEssence).toHaveTextContent('Ninguna (opcional)');
    await user.click(screen.getByRole('combobox', { name: /Esencia 1/ }));
    const options = await screen.findByRole('listbox');
    expect(
      within(options).getByRole('option', { name: 'Olivo' }),
    ).not.toHaveAttribute('aria-disabled');
  });

  test('adds a blend after clearing an optional essence', async () => {
    const user = renderForm([...essences, buildEssence('cherry', 'Cerezo', 5)]);

    await choose(user, /Elige Tu Base/, 'Agua');
    await choose(user, /Esencia 1/, 'Olivo');
    await choose(user, /Esencia 2/, 'Álamo');
    await choose(user, /Esencia 3/, 'Cerezo');
    await choose(user, /Esencia 3/, 'Ninguna (opcional)');
    await waitFor(() =>
      expect(
        screen.queryByRole('option', { name: 'Ninguna (opcional)' }),
      ).not.toBeInTheDocument(),
    );

    expect(getAddButton()).toBeEnabled();
    await user.click(getAddButton());
    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: 'Mezcla Personalizada (Olivo, Álamo)' }),
    );
  });

  test('explains that there are not enough essences', () => {
    renderForm([essences[0], essences[2]]);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ahora no hay suficientes esencias con stock',
    );
  });

  test('explains that the cart has every unit of an essence', async () => {
    mockCanAddToCart.mockReturnValue(false);
    const user = renderForm();

    await choose(user, /Elige Tu Base/, 'Brandy');
    await choose(user, /Esencia 1/, 'Olivo');
    await choose(user, /Esencia 2/, 'Álamo');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Tu carrito ya tiene todas las unidades disponibles',
    );
    expect(getAddButton()).toBeDisabled();
  });
});
