import { cleanup, render, screen } from '@testing-library/react';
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

vi.mock('@/features/products/use-cart', () => ({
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

const chooseBase = (user: ReturnType<typeof userEvent.setup>, name: RegExp) =>
  user.click(screen.getByRole('radio', { name }));

const getEssence = (name: string) => screen.getByRole('button', { name });

const getAddButton = () =>
  screen.getByRole('button', {
    name: es.CustomBlendForm.addToCart,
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
    expect(getAddButton()).toBeDisabled();

    await chooseBase(user, /Agua/);
    await user.click(getEssence('Olivo'));
    await user.click(getEssence('Álamo'));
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

  test('does not let the customer choose an essence without stock', () => {
    renderForm();

    expect(getEssence('Haya (Sin stock)')).toBeDisabled();
  });

  test('takes an essence out of the blend', async () => {
    const user = renderForm([...essences, buildEssence('cherry', 'Cerezo', 5)]);

    await chooseBase(user, /Agua/);
    await user.click(getEssence('Olivo'));
    await user.click(getEssence('Cerezo'));
    await user.click(getEssence('Álamo'));
    expect(getEssence('Cerezo')).toHaveAttribute('aria-pressed', 'true');
    await user.click(getEssence('Cerezo'));

    expect(getEssence('Cerezo')).toHaveAttribute('aria-pressed', 'false');
    await user.click(getAddButton());
    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: 'Mezcla Personalizada (Olivo, Álamo)' }),
    );
  });

  test('stops at seven essences', async () => {
    const user = renderForm(
      Array.from({ length: 8 }, (_, index) =>
        buildEssence(`essence-${index}`, `Flor ${index}`, 5),
      ),
    );

    for (let index = 0; index < 7; index += 1) {
      await user.click(getEssence(`Flor ${index}`));
    }

    expect(getEssence('Flor 7')).toBeDisabled();
    expect(getEssence('Flor 0')).toBeEnabled();
  });

  test('finds an essence by its name', async () => {
    const user = renderForm();

    await user.type(screen.getByRole('searchbox'), 'alamo');

    expect(getEssence('Álamo')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Olivo' }),
    ).not.toBeInTheDocument();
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

    await chooseBase(user, /Brandy/);
    await user.click(getEssence('Olivo'));
    await user.click(getEssence('Álamo'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Tu carrito ya tiene todas las unidades disponibles',
    );
    expect(getAddButton()).toBeDisabled();
  });
});
