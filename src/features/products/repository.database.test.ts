import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderRepository } from '@/features/orders/repository';
import type { CreateOrderItem } from '@/features/orders/types';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestProduct,
  createTestUser,
  resetDatabase,
} from '@/test/database/test-data';

import { productRepository } from './repository';

vi.mock('server-only', () => ({}));

const orderProduct = async (item: Partial<CreateOrderItem>) => {
  const customer = await createTestUser('USER');
  await orderRepository.create(
    buildTestOrder({ userId: customer.id, items: [buildTestOrderItem(item)] }),
  );
};

const getNames = (products: { name: string }[]) =>
  products.map(({ name }) => name);

beforeEach(resetDatabase);

describe('creating a product', () => {
  test('the same name saved twice at once is saved once', async () => {
    const { categoryId } = await createTestProduct();
    const cube = {
      name: 'Cube',
      description: 'A resin figure',
      priceCents: 1_999,
      stock: 5,
      categoryId,
    };

    const created = await Promise.all([
      productRepository.create(cube),
      productRepository.create(cube),
    ]);

    expect(created.filter(Boolean)).toHaveLength(1);
    expect(await productRepository.count()).toBe(2);
  });
});

describe('finding products', () => {
  test('lists the newest first, each with its category', async () => {
    const older = await createTestProduct({
      name: 'Older',
      createdAt: new Date('2030-01-01T00:00:00Z'),
    });
    await createTestProduct({
      name: 'Newer',
      createdAt: new Date('2030-01-02T00:00:00Z'),
      isActive: false,
    });

    const products = await productRepository.findMany();

    expect(getNames(products)).toEqual(['Newer', 'Older']);
    expect(products[1]).toMatchObject({
      ...older,
      category: { id: older.categoryId },
    });
  });

  test('separates the products for sale from the hidden ones', async () => {
    const cube = await createTestProduct({ name: 'Cube' });
    await createTestProduct({ name: 'Hidden', isActive: false });

    expect(
      getNames(await productRepository.findMany({ isActive: true })),
    ).toEqual(['Cube']);
    expect(
      getNames(await productRepository.findMany({ isActive: false })),
    ).toEqual(['Hidden']);
    expect(getNames(await productRepository.findCatalog())).toEqual(['Cube']);
    expect(getNames(await productRepository.findStockLevels())).toEqual([
      'Cube',
    ]);
    expect(await productRepository.findLive()).toEqual([
      { id: cube.id, stock: cube.stock, priceCents: cube.priceCents },
    ]);
  });

  test('orders the catalog by name and the stock by what runs out first', async () => {
    await createTestProduct({ name: 'Sphere', stock: 1 });
    await createTestProduct({ name: 'Cube', stock: 9 });
    await createTestProduct({ name: 'Aura', stock: 9 });

    expect(getNames(await productRepository.findCatalog())).toEqual([
      'Aura',
      'Cube',
      'Sphere',
    ]);
    expect(getNames(await productRepository.findStockLevels())).toEqual([
      'Sphere',
      'Aura',
      'Cube',
    ]);
  });

  test('finds one by its id or name, also when it is hidden', async () => {
    const hidden = await createTestProduct({ name: 'Hidden', isActive: false });

    expect(await productRepository.findById(hidden.id)).toMatchObject(hidden);
    expect(await productRepository.findByName('Hidden')).toEqual(hidden);
    expect(await productRepository.findById('missing')).toBeUndefined();
    expect(await productRepository.findByName('hidden')).toBeUndefined();
  });

  test('gives the stock of a product only while it is for sale', async () => {
    const cube = await createTestProduct({ name: 'Cube' });
    const hidden = await createTestProduct({ isActive: false });

    expect(await productRepository.findByIdWithStock(cube.id)).toEqual({
      stock: cube.stock,
      name: 'Cube',
      description: cube.description,
      priceCents: cube.priceCents,
      categorySlug: null,
    });
    expect(
      await productRepository.findByIdWithStock(hidden.id),
    ).toBeUndefined();
  });

  test('gives the names of the products that were asked', async () => {
    const cube = await createTestProduct({ name: 'Cube' });
    await createTestProduct({ name: 'Sphere' });

    expect(await productRepository.findNames([cube.id, 'missing'])).toEqual([
      { id: cube.id, name: 'Cube' },
    ]);
    expect(await productRepository.findNames([])).toEqual([]);
  });
});

describe('products that were ordered', () => {
  test('are known when they were bought alone or inside a blend', async () => {
    const cube = await createTestProduct();
    const olive = await createTestProduct();
    const aspen = await createTestProduct();
    const unsold = await createTestProduct();
    await orderProduct({ productId: cube.id });
    await orderProduct({
      customBlendEssenceIds: [olive.id, aspen.id],
      base: 'water',
    });

    expect(await productRepository.hasOrders(cube.id)).toBe(true);
    expect(await productRepository.hasOrders(olive.id)).toBe(true);
    expect(await productRepository.hasOrders(aspen.id)).toBe(true);
    expect(await productRepository.hasOrders(unsold.id)).toBe(false);
  });
});

describe('changing a product', () => {
  test('two people who change the same stock at once do not mix', async () => {
    const { id } = await createTestProduct({ stock: 10 });

    const updates = await Promise.all([
      productRepository.update(id, { stock: 15 }, 10),
      productRepository.update(id, { stock: 8 }, 10),
    ]);

    const [saved, ...others] = updates.filter(
      (product) => product !== undefined,
    );
    expect(others).toEqual([]);
    expect(await productRepository.findById(id)).toMatchObject({
      stock: saved.stock,
    });
  });

  test('changes a hidden or visible product without looking at its stock', async () => {
    const cube = await createTestProduct({ stock: 10 });
    const sphere = await createTestProduct();

    expect(
      await productRepository.update(cube.id, { isActive: false }),
    ).toMatchObject({ id: cube.id, isActive: false, stock: 10 });
    expect(await productRepository.findById(sphere.id)).toMatchObject(sphere);
  });

  test('deletes only that product', async () => {
    const cube = await createTestProduct();
    const sphere = await createTestProduct();

    expect(await productRepository.delete(cube.id)).toEqual(cube);
    expect(await productRepository.delete(cube.id)).toBeUndefined();
    expect(await productRepository.findById(sphere.id)).toBeDefined();
  });
});
