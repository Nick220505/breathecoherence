import { cacheTag, revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { activityService } from '@/features/activity/service';
import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';

import {
  InsufficientStockError,
  ProductBaseRequiredError,
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
  ProductStockChangedError,
} from './errors';
import { deleteProductImage, uploadProductImage } from './image-storage';
import { productRepository } from './repository';
import type { Product } from './schema';
import { productService } from './service';
import type {
  CartItemInput,
  ProductStockInfo,
  ProductStockLevel,
  ProductWithCategory,
} from './types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock('./image-storage', () => ({
  uploadProductImage: vi.fn(),
  deleteProductImage: vi.fn(),
}));
vi.mock('./repository', () => ({
  productRepository: {
    findMany: vi.fn(),
    findLive: vi.fn(),
    findCatalog: vi.fn(),
    findStockLevels: vi.fn(),
    count: vi.fn(),
    findById: vi.fn(),
    findByIdWithStock: vi.fn(),
    findNames: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findByName: vi.fn(),
    hasOrders: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock('@/features/translations/service', () => ({
  translationService: {
    getTranslatedEntities: vi.fn(),
    getTranslatedEntity: vi.fn(),
    getChangedFields: vi.fn(),
    translateFields: vi.fn(),
    saveTranslations: vi.fn(),
    deleteTranslations: vi.fn(),
  },
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: {
    translationConfig: {
      entityType: 'Category',
      translatableFields: ['name', 'description'],
    },
  },
}));

const category = {
  id: 'category-1',
  name: 'Sacred Geometry',
  description: 'Geometry items',
  slug: 'sacred-geometry',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const savedImageUrl =
  'https://store.public.blob.vercel-storage.com/products/saved.webp';
const newImageUrl =
  'https://store.public.blob.vercel-storage.com/products/new.webp';
const newImage = 'data:image/webp;base64,AAAA';

const buildProduct = (
  overrides: Partial<ProductWithCategory> = {},
): ProductWithCategory => ({
  id: 'product-1',
  name: 'Tourmaline Pendant',
  description: 'A protective pendant',
  priceCents: 2125,
  stock: 5,
  minStock: 5,
  isActive: true,
  imageUrl: savedImageUrl,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  categoryId: 'category-1',
  category,
  ...overrides,
});

const buildProductWithDefaultName = (
  overrides: Partial<ProductWithCategory> = {},
) => ({
  ...buildProduct(overrides),
  category: { ...category, defaultName: category.name },
});

const buildStockLevel = (
  overrides: Partial<ProductStockLevel> = {},
): ProductStockLevel => ({
  id: 'product-1',
  name: 'Tourmaline Pendant',
  stock: 2,
  minStock: 5,
  updatedAt: new Date('2026-01-03T00:00:00Z'),
  ...overrides,
});

const productData = {
  name: 'Tourmaline Pendant',
  description: 'A protective pendant',
  priceCents: 2125,
  minStock: 5,
  categoryId: 'category-1',
};

const translations = [
  {
    entityType: 'Product',
    locale: 'es',
    field: 'name',
    value: 'Colgante de turmalina',
  },
];

describe('ProductService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(translationService.getTranslatedEntity).mockImplementation(
      async (entity) => entity,
    );
    vi.mocked(translationService.getTranslatedEntities).mockImplementation(
      async (entities) => entities,
    );
  });

  describe('getAll', () => {
    test('returns products with translated categories', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([buildProduct()]);

      const result = await productService.getAll('en');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('product-1');
      expect(result[0].category).toEqual({
        ...category,
        defaultName: 'Sacred Geometry',
      });
      expect(productRepository.findMany).toHaveBeenCalledTimes(1);
    });

    test('translates products and their unique categories in two batched lookups', async () => {
      const products = [
        buildProduct(),
        buildProduct({ id: 'product-2', name: 'Rose Quartz Bracelet' }),
      ];
      vi.mocked(productRepository.findMany).mockResolvedValue(products);

      await productService.getAll('es');

      expect(translationService.getTranslatedEntities).toHaveBeenCalledTimes(2);
      expect(translationService.getTranslatedEntities).toHaveBeenCalledWith(
        products,
        'es',
        productService.translationConfig,
      );
      expect(translationService.getTranslatedEntities).toHaveBeenCalledWith(
        [category],
        'es',
        categoryService.translationConfig,
      );
    });

    test('keeps the default category name next to the translated one', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([buildProduct()]);
      vi.mocked(translationService.getTranslatedEntities).mockImplementation(
        async (entities) =>
          entities.map((entity) => ({ ...entity, name: 'Geometría sagrada' })),
      );

      const [product] = await productService.getAll('es');

      expect(product.category).toMatchObject({
        name: 'Geometría sagrada',
        defaultName: 'Sacred Geometry',
      });
    });

    test('handles a product without a category', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([
        buildProduct({ category: null }),
      ]);

      const result = await productService.getAll('en');

      expect(result[0].category).toBeNull();
    });
  });

  describe('getActive', () => {
    test('shows the current stock next to the saved catalog', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([
        buildProduct({ stock: 5 }),
      ]);
      vi.mocked(productRepository.findLive).mockResolvedValue([
        { id: 'product-1', stock: 0, priceCents: buildProduct().priceCents },
      ]);

      const result = await productService.getActive('en');

      expect(result).toEqual([buildProductWithDefaultName({ stock: 0 })]);
      expect(cacheTag).toHaveBeenCalledWith('catalog');
      expect(productRepository.findMany).toHaveBeenCalledWith({
        isActive: true,
      });
    });

    test('leaves out a product that is no longer active', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([
        buildProduct(),
        buildProduct({ id: 'product-2' }),
      ]);
      vi.mocked(productRepository.findLive).mockResolvedValue([
        { id: 'product-2', stock: 3, priceCents: buildProduct().priceCents },
      ]);

      const result = await productService.getActive('en');

      expect(result.map(({ id }) => id)).toEqual(['product-2']);
    });

    test.each([
      { change: 'a product is missing', saved: [] },
      { change: 'a price changed', saved: [buildProduct({ priceCents: 1 })] },
    ])(
      'reads the current catalog when $change in the saved one',
      async ({ saved }) => {
        const product = buildProduct({ stock: 4 });
        vi.mocked(productRepository.findMany)
          .mockResolvedValueOnce(saved)
          .mockResolvedValueOnce([product]);
        vi.mocked(productRepository.findLive).mockResolvedValue([product]);

        const result = await productService.getActive('en');

        expect(result).toEqual([buildProductWithDefaultName({ stock: 4 })]);
      },
    );
  });

  describe('getByCategory', () => {
    test('returns the active products of the category with the slug', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([
        buildProduct(),
        buildProduct({ id: 'product-2', category: null }),
      ]);
      vi.mocked(productRepository.findLive).mockResolvedValue([
        { id: 'product-1', stock: 5, priceCents: buildProduct().priceCents },
        { id: 'product-2', stock: 5, priceCents: buildProduct().priceCents },
      ]);

      const result = await productService.getByCategory(
        'sacred-geometry',
        'en',
      );

      expect(result.map(({ id }) => id)).toEqual(['product-1']);
    });
  });

  describe('getLowStock', () => {
    test('returns the products at or below their own minimum with the translated name', async () => {
      vi.mocked(productRepository.findStockLevels).mockResolvedValue([
        buildStockLevel({ id: 'out', stock: 0, minStock: 0 }),
        buildStockLevel({ id: 'at-minimum', stock: 5, minStock: 5 }),
        buildStockLevel({ id: 'above-minimum', stock: 6, minStock: 5 }),
        buildStockLevel({ id: 'high-minimum', stock: 30, minStock: 40 }),
      ]);
      vi.mocked(translationService.getTranslatedEntities).mockImplementation(
        async (entities) =>
          entities.map((entity) => ({ ...entity, name: 'Colgante' })),
      );

      const result = await productService.getLowStock('es');

      expect(result.map(({ id }) => id)).toEqual([
        'out',
        'at-minimum',
        'high-minimum',
      ]);
      expect(result[0].name).toBe('Colgante');
    });
  });

  describe('getById', () => {
    test('returns the product when found', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());

      const result = await productService.getById('product-1', 'en');

      expect(result.id).toBe('product-1');
      expect(productRepository.findById).toHaveBeenCalledWith('product-1');
    });

    test('throws ProductNotFoundError when missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(productService.getById('missing', 'en')).rejects.toThrow(
        ProductNotFoundError,
      );
    });
  });

  describe('getActiveById', () => {
    test('returns an active product', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());

      const result = await productService.getActiveById('product-1', 'en');

      expect(result.id).toBe('product-1');
      expect(result).not.toHaveProperty('minStock');
    });

    test('treats an inactive product as missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(
        buildProduct({ isActive: false }),
      );

      await expect(
        productService.getActiveById('product-1', 'en'),
      ).rejects.toThrow(ProductNotFoundError);
    });
  });

  describe('getCount', () => {
    test('returns the repository count', async () => {
      vi.mocked(productRepository.count).mockResolvedValue(12);

      expect(await productService.getCount()).toBe(12);
    });
  });

  describe('getCatalog', () => {
    test('translates products and categories and keeps price, stock and description', async () => {
      const catalogProduct = {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
        stock: 0,
        imageUrl: null,
        category,
      };
      vi.mocked(productRepository.findCatalog).mockResolvedValue([
        catalogProduct,
      ]);
      vi.mocked(translationService.getTranslatedEntities).mockImplementation(
        async (entities, _locale, { entityType }) =>
          entities.map((entity) => ({
            ...entity,
            name:
              entityType === 'Category'
                ? 'Geometría Sagrada'
                : 'Colgante de Turmalina',
          })),
      );

      const catalog = await productService.getCatalog('es');

      expect(catalog).toEqual([
        {
          ...catalogProduct,
          name: 'Colgante de Turmalina',
          category: {
            ...category,
            name: 'Geometría Sagrada',
            defaultName: 'Sacred Geometry',
          },
        },
      ]);
    });
  });

  describe('getStockLevels', () => {
    test('returns the translated stock levels ordered by stock', async () => {
      const stockLevels = [
        buildStockLevel(),
        buildStockLevel({ id: 'product-2', stock: 7 }),
      ];
      vi.mocked(productRepository.findStockLevels).mockResolvedValue(
        stockLevels,
      );

      const result = await productService.getStockLevels('es');

      expect(result).toEqual(stockLevels);
      expect(translationService.getTranslatedEntities).toHaveBeenCalledWith(
        stockLevels,
        'es',
        productService.translationConfig,
      );
    });
  });

  describe('getByIdWithStock', () => {
    test('returns stock info when found', async () => {
      vi.mocked(productRepository.findByIdWithStock).mockResolvedValue({
        stock: 5,
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
        categorySlug: 'sacred-geometry',
      });

      const result = await productService.getByIdWithStock('product-1');

      expect(result).toEqual({
        stock: 5,
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
        categorySlug: 'sacred-geometry',
      });
    });

    test('throws ProductNotFoundError when missing', async () => {
      vi.mocked(productRepository.findByIdWithStock).mockResolvedValue(
        undefined,
      );

      await expect(productService.getByIdWithStock('missing')).rejects.toThrow(
        ProductNotFoundError,
      );
    });
  });

  describe('validateCartItems', () => {
    const buildStockInfo = (
      overrides: Partial<ProductStockInfo> = {},
    ): ProductStockInfo => ({
      stock: 5,
      name: 'Olive Essence',
      description: 'Olive essence',
      priceCents: 1200,
      categorySlug: 'flower-essence',
      ...overrides,
    });
    const productsById = new Map<string, ProductStockInfo>();
    const buildBlend = (
      id: string,
      quantity: number,
      essenceIds = ['essence-1', 'essence-2'],
    ): CartItemInput => ({
      id,
      quantity,
      customBlend: { base: 'water', essenceIds },
    });

    beforeEach(() => {
      productsById.clear();
      productsById.set('essence-1', buildStockInfo());
      productsById.set('essence-2', buildStockInfo({ name: 'Aspen Essence' }));
      productsById.set(
        'pendant-1',
        buildStockInfo({
          name: 'Tourmaline Pendant',
          description: 'A protective pendant',
          priceCents: 2125,
          categorySlug: 'sacred-geometry',
        }),
      );
      vi.mocked(productRepository.findByIdWithStock).mockImplementation((id) =>
        Promise.resolve(productsById.get(id)),
      );
    });

    test('returns the current product data and ignores the base of other products', async () => {
      const result = await productService.validateCartItems([
        { id: 'pendant-1', quantity: 3, base: 'water' },
      ]);

      expect(result).toEqual([
        {
          id: 'pendant-1',
          productId: 'pendant-1',
          quantity: 3,
          name: 'Tourmaline Pendant',
          description: 'A protective pendant',
          imageBase64: null,
          priceCents: 2125,
          customBlendEssenceIds: null,
          base: null,
        },
      ]);
    });

    test('keeps two bases of one essence as two lines', async () => {
      const result = await productService.validateCartItems([
        { id: 'essence-1', quantity: 1, base: 'water' },
        { id: 'essence-1', quantity: 2, base: 'brandy' },
      ]);

      expect(result).toMatchObject([
        { productId: 'essence-1', quantity: 1, base: 'water' },
        { productId: 'essence-1', quantity: 2, base: 'brandy' },
      ]);
      expect(productRepository.findByIdWithStock).toHaveBeenCalledTimes(1);
    });

    test('requires the base of a flower essence', async () => {
      await expect(
        productService.validateCartItems([{ id: 'essence-1', quantity: 1 }]),
      ).rejects.toThrow(ProductBaseRequiredError);
    });

    test('builds a custom blend from its essences', async () => {
      const result = await productService.validateCartItems([
        buildBlend('custom-blend-1', 1),
      ]);

      expect(result).toEqual([
        {
          id: 'custom-blend-1',
          productId: null,
          quantity: 1,
          name: 'Custom Blend (Olive Essence, Aspen Essence)',
          description: 'Base: water; Essences: Olive Essence, Aspen Essence',
          priceCents: 1999,
          imageBase64: '/images/custom-blend.jpg',
          customBlendEssenceIds: ['essence-1', 'essence-2'],
          base: 'water',
        },
      ]);
    });

    test.each<{ name: string; items: CartItemInput[] }>([
      {
        name: 'one product above its stock',
        items: [{ id: 'pendant-1', quantity: 6 }],
      },
      {
        name: 'two bases of one essence',
        items: [
          { id: 'essence-1', quantity: 3, base: 'water' },
          { id: 'essence-1', quantity: 3, base: 'brandy' },
        ],
      },
      {
        name: 'two blends that share an essence',
        items: [buildBlend('blend-1', 3), buildBlend('blend-2', 3)],
      },
      {
        name: 'a blend and one of its essences',
        items: [
          buildBlend('blend-1', 3),
          { id: 'essence-2', quantity: 3, base: 'water' },
        ],
      },
    ])('adds up the units of $name', async ({ items }) => {
      await expect(productService.validateCartItems(items)).rejects.toThrow(
        InsufficientStockError,
      );
    });

    test('accepts a cart that uses exactly the available units', async () => {
      await expect(
        productService.validateCartItems([
          buildBlend('blend-1', 3),
          { id: 'essence-2', quantity: 2, base: 'water' },
        ]),
      ).resolves.toHaveLength(2);
    });

    test('rejects a blend with a product that is not a flower essence', async () => {
      await expect(
        productService.validateCartItems([
          buildBlend('blend-1', 1, ['essence-1', 'pendant-1']),
        ]),
      ).rejects.toThrow(ProductNotFoundError);
    });

    test.each([[['essence-1']], [['essence-1', 'essence-1']]])(
      'rejects a blend with the essences %j',
      async (essenceIds) => {
        await expect(
          productService.validateCartItems([
            buildBlend('blend-1', 1, essenceIds),
          ]),
        ).rejects.toThrow(ProductNotFoundError);
      },
    );

    test('shortens a long blend name to the size of the column', async () => {
      productsById.set('essence-1', buildStockInfo({ name: 'a'.repeat(250) }));

      const [{ name }] = await productService.validateCartItems([
        buildBlend('blend-1', 1),
      ]);

      expect(name).toHaveLength(255);
      expect(name.endsWith('...')).toBe(true);
    });
  });

  describe('getNames', () => {
    test('returns the translated and the default names', async () => {
      vi.mocked(productRepository.findNames).mockResolvedValue([
        { id: 'essence-1', name: 'Olive' },
      ]);

      await productService.getNames(['essence-1'], 'es');

      expect(translationService.getTranslatedEntities).toHaveBeenCalledWith(
        [{ id: 'essence-1', name: 'Olive', defaultName: 'Olive' }],
        'es',
        productService.translationConfig,
      );
    });

    test('does not query without products', async () => {
      await expect(productService.getNames([], 'es')).resolves.toEqual([]);
      expect(productRepository.findNames).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    beforeEach(() => {
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name: 'Tourmaline Pendant' },
        translations,
      });
    });

    test('creates the product and its translations', async () => {
      const created: Product = buildProduct();
      vi.mocked(productRepository.create).mockResolvedValue(created);

      await productService.create(
        { ...productData, image: null, stock: 5 },
        'en',
        'staff-1',
      );

      expect(productRepository.create).toHaveBeenCalledWith({
        ...productData,
        stock: 5,
        imageUrl: null,
      });
      expect(uploadProductImage).not.toHaveBeenCalled();
      expect(translationService.saveTranslations).toHaveBeenCalledWith(
        'product-1',
        translations,
      );
    });

    test('throws ProductNameAlreadyExistsError when the name is taken', async () => {
      vi.mocked(productRepository.create).mockResolvedValue(undefined);

      await expect(
        productService.create(
          { ...productData, image: null, stock: 5 },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(translationService.saveTranslations).not.toHaveBeenCalled();
    });

    test('uploads the photo and saves only its URL', async () => {
      vi.mocked(uploadProductImage).mockResolvedValue(newImageUrl);
      vi.mocked(productRepository.create).mockResolvedValue(buildProduct());

      await productService.create(
        { ...productData, image: newImage, stock: 5 },
        'en',
        'staff-1',
      );

      expect(uploadProductImage).toHaveBeenCalledWith(newImage);
      expect(productRepository.create).toHaveBeenCalledWith({
        ...productData,
        stock: 5,
        imageUrl: newImageUrl,
      });
      expect(deleteProductImage).not.toHaveBeenCalled();
    });

    test('deletes the uploaded photo when the product was not created', async () => {
      vi.mocked(uploadProductImage).mockResolvedValue(newImageUrl);
      vi.mocked(productRepository.create).mockResolvedValue(undefined);

      await expect(
        productService.create(
          { ...productData, image: newImage, stock: 5 },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(deleteProductImage).toHaveBeenCalledWith(newImageUrl);
    });

    test('saves nothing when the photo cannot be uploaded', async () => {
      vi.mocked(uploadProductImage).mockRejectedValue(
        new Error('Storage is not available'),
      );

      await expect(
        productService.create(
          { ...productData, image: newImage, stock: 5 },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow('Storage is not available');
      expect(productRepository.create).not.toHaveBeenCalled();
    });

    test('saves nothing when the translation fails', async () => {
      vi.mocked(translationService.translateFields).mockRejectedValue(
        new Error('Translation is not available'),
      );

      await expect(
        productService.create(
          { ...productData, image: null, stock: 5 },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow('Translation is not available');
      expect(productRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    beforeEach(() => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.findByName).mockResolvedValue(undefined);
      vi.mocked(productRepository.update).mockResolvedValue(buildProduct());
      vi.mocked(translationService.getChangedFields).mockReturnValue({});
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: {},
        translations: [],
      });
    });

    test('does not write the stock or the texts when they did not change', async () => {
      await productService.update('product-1', productData, 'en', 'staff-1');

      const { name, description, ...unchangedTextData } = productData;
      expect(translationService.getChangedFields).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'product-1' }),
        { name, description },
        productService.translationConfig,
      );
      expect(translationService.translateFields).toHaveBeenCalledWith(
        {},
        'en',
        productService.translationConfig,
      );
      expect(productRepository.update).toHaveBeenCalledWith(
        'product-1',
        unchangedTextData,
        undefined,
      );
    });

    test('records only the price and the stock that changed', async () => {
      const { priceCents } = buildProduct();
      const entry = {
        staffId: 'staff-1',
        entityId: 'product-1',
        entityName: buildProduct().name,
      };
      await productService.update('product-1', productData, 'en', 'staff-1');
      expect(activityService.record).toHaveBeenLastCalledWith();

      vi.mocked(productRepository.update).mockResolvedValue(
        buildProduct({ priceCents: 9_900 }),
      );
      await productService.update(
        'product-1',
        { ...productData, stockChange: { from: 3, to: 0 } },
        'en',
        'staff-1',
      );

      expect(activityService.record).toHaveBeenLastCalledWith(
        {
          ...entry,
          action: 'PRODUCT_PRICE_CHANGED',
          previousValue: priceCents,
          newValue: 9_900,
        },
        {
          ...entry,
          action: 'PRODUCT_STOCK_CHANGED',
          previousValue: 3,
          newValue: 0,
        },
      );
    });

    test('keeps the saved photo when no photo is sent', async () => {
      await productService.update('product-1', productData, 'en', 'staff-1');

      const [, writtenData] = vi.mocked(productRepository.update).mock.calls[0];
      expect(writtenData.imageUrl).toBeUndefined();
      expect(deleteProductImage).not.toHaveBeenCalled();
    });

    test('replaces the photo and deletes the earlier one', async () => {
      vi.mocked(uploadProductImage).mockResolvedValue(newImageUrl);

      await productService.update(
        'product-1',
        { ...productData, image: newImage },
        'en',
        'staff-1',
      );

      const [, writtenData] = vi.mocked(productRepository.update).mock.calls[0];
      expect(writtenData.imageUrl).toBe(newImageUrl);
      expect(vi.mocked(deleteProductImage).mock.calls).toEqual([
        [savedImageUrl],
      ]);
    });

    test('removes the photo and its file', async () => {
      await productService.update(
        'product-1',
        { ...productData, image: null },
        'en',
        'staff-1',
      );

      const [, writtenData] = vi.mocked(productRepository.update).mock.calls[0];
      expect(writtenData.imageUrl).toBeNull();
      expect(uploadProductImage).not.toHaveBeenCalled();
      expect(deleteProductImage).toHaveBeenCalledWith(savedImageUrl);
    });

    test('deletes only the new photo when the product could not be saved', async () => {
      vi.mocked(uploadProductImage).mockResolvedValue(newImageUrl);
      vi.mocked(productRepository.update).mockResolvedValue(undefined);

      await expect(
        productService.update(
          'product-1',
          { ...productData, image: newImage },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow(ProductStockChangedError);
      expect(vi.mocked(deleteProductImage).mock.calls).toEqual([[newImageUrl]]);
    });

    test('writes only the changed text and its translations', async () => {
      const changedFields = { name: 'Black Tourmaline' };
      vi.mocked(translationService.getChangedFields).mockReturnValue(
        changedFields,
      );
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: changedFields,
        translations,
      });

      await productService.update(
        'product-1',
        { ...productData, name: 'Black Tourmaline' },
        'en',
        'staff-1',
      );

      expect(translationService.translateFields).toHaveBeenCalledWith(
        changedFields,
        'en',
        productService.translationConfig,
      );
      const [, writtenData] = vi.mocked(productRepository.update).mock.calls[0];
      expect(writtenData.name).toBe('Black Tourmaline');
      expect(writtenData).not.toHaveProperty('description');
      expect(translationService.saveTranslations).toHaveBeenCalledWith(
        'product-1',
        translations,
      );
    });

    test('writes the new stock only over the stock the person saw', async () => {
      await productService.update(
        'product-1',
        { ...productData, stockChange: { from: 5, to: 9 } },
        'en',
        'staff-1',
      );

      expect(productRepository.update).toHaveBeenCalledWith(
        'product-1',
        expect.objectContaining({ stock: 9 }),
        5,
      );
    });

    test('throws ProductStockChangedError when the stock moved meanwhile', async () => {
      vi.mocked(productRepository.update).mockResolvedValue(undefined);

      await expect(
        productService.update(
          'product-1',
          { ...productData, stockChange: { from: 5, to: 9 } },
          'en',
          'staff-1',
        ),
      ).rejects.toThrow(ProductStockChangedError);
      expect(translationService.saveTranslations).not.toHaveBeenCalled();
    });

    test('throws ProductNameAlreadyExistsError when another product has the name', async () => {
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name: 'Rose Quartz Bracelet' },
        translations,
      });
      vi.mocked(productRepository.findByName).mockResolvedValue(
        buildProduct({ id: 'product-2' }),
      );

      await expect(
        productService.update('product-1', productData, 'en', 'staff-1'),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(productRepository.update).not.toHaveBeenCalled();
    });

    test('saves nothing when the translation fails', async () => {
      vi.mocked(translationService.translateFields).mockRejectedValue(
        new Error('Translation is not available'),
      );

      await expect(
        productService.update('product-1', productData, 'en', 'staff-1'),
      ).rejects.toThrow('Translation is not available');
      expect(productRepository.update).not.toHaveBeenCalled();
    });

    test('throws ProductNotFoundError when the product is missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(
        productService.update('missing', productData, 'en', 'staff-1'),
      ).rejects.toThrow(ProductNotFoundError);
      expect(translationService.translateFields).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    test('deactivates the product without touching anything else', async () => {
      vi.mocked(productRepository.update).mockResolvedValue(
        buildProduct({ isActive: false }),
      );

      const result = await productService.updateStatus(
        'product-1',
        { isActive: false },
        'en',
      );

      expect(result.isActive).toBe(false);
      expect(productRepository.update).toHaveBeenCalledWith('product-1', {
        isActive: false,
      });
    });

    test('throws ProductNotFoundError when the product is missing', async () => {
      vi.mocked(productRepository.update).mockResolvedValue(undefined);

      await expect(
        productService.updateStatus('missing', { isActive: true }, 'en'),
      ).rejects.toThrow(ProductNotFoundError);
    });
  });

  describe('saved catalog of the store', () => {
    beforeEach(() => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: {},
        translations: [],
      });
      vi.mocked(productRepository.create).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.update).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.hasOrders).mockResolvedValue(false);
    });

    test.each([
      [
        'create',
        () =>
          productService.create(
            { ...productData, stock: 5, image: null },
            'en',
            'staff-1',
          ),
      ],
      [
        'update',
        () => productService.update('product-1', productData, 'en', 'staff-1'),
      ],
      [
        'updateStatus',
        () =>
          productService.updateStatus('product-1', { isActive: true }, 'en'),
      ],
      ['delete', () => productService.delete('product-1', 'en', 'staff-1')],
    ])('%s replaces it at once', async (_method, changeProduct) => {
      await changeProduct();

      expect(revalidateTag).toHaveBeenCalledExactlyOnceWith('catalog', {
        expire: 0,
      });
    });

    test('stays the same when nothing was saved', async () => {
      vi.mocked(productRepository.hasOrders).mockResolvedValue(true);

      await expect(
        productService.delete('product-1', 'en', 'staff-1'),
      ).rejects.toThrow(ProductHasOrdersError);

      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    test('deletes a product that has no orders', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.hasOrders).mockResolvedValue(false);
      vi.mocked(productRepository.delete).mockResolvedValue(buildProduct());

      const result = await productService.delete('product-1', 'en', 'staff-1');

      expect(result.id).toBe('product-1');
      expect(translationService.deleteTranslations).toHaveBeenCalledTimes(1);
      expect(productRepository.delete).toHaveBeenCalledWith('product-1');
      expect(deleteProductImage).toHaveBeenCalledWith(savedImageUrl);
    });

    test('throws ProductHasOrdersError and does not delete', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.hasOrders).mockResolvedValue(true);

      await expect(
        productService.delete('product-1', 'en', 'staff-1'),
      ).rejects.toThrow(ProductHasOrdersError);

      expect(productRepository.delete).not.toHaveBeenCalled();
      expect(deleteProductImage).not.toHaveBeenCalled();
      expect(translationService.deleteTranslations).not.toHaveBeenCalled();
    });

    test('throws ProductNotFoundError when the product is missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(
        productService.delete('missing', 'en', 'staff-1'),
      ).rejects.toThrow(ProductNotFoundError);
    });
  });
});
