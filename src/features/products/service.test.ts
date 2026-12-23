import { beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';

import {
  InsufficientStockError,
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
  ProductStockChangedError,
} from './errors';
import { productRepository } from './repository';
import type { Product } from './schema';
import { productService } from './service';
import type { ProductStockLevel, ProductWithCategory } from './types';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  productRepository: {
    findMany: vi.fn(),
    findCatalog: vi.fn(),
    findStockLevels: vi.fn(),
    count: vi.fn(),
    findById: vi.fn(),
    findByIdWithStock: vi.fn(),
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
  imageBase64: 'data:image/png;base64,AAAA',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  categoryId: 'category-1',
  category,
  ...overrides,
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
  imageBase64: null,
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
    test('leaves the inactive products out', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([buildProduct()]);

      const result = await productService.getActive('en');

      expect(result).toHaveLength(1);
      expect(productRepository.findMany).toHaveBeenCalledWith({
        isActive: true,
      });
    });
  });

  describe('getByCategory', () => {
    test('returns the active products of the category with the slug', async () => {
      vi.mocked(productRepository.findMany).mockResolvedValue([buildProduct()]);

      const result = await productService.getByCategory(
        'sacred-geometry',
        'en',
      );

      expect(result).toHaveLength(1);
      expect(productRepository.findMany).toHaveBeenCalledWith({
        categorySlug: 'sacred-geometry',
        isActive: true,
      });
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
      });

      const result = await productService.getByIdWithStock('product-1');

      expect(result).toEqual({
        stock: 5,
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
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
    test('combines duplicate items and returns current product data', async () => {
      vi.mocked(productRepository.findByIdWithStock).mockResolvedValue({
        stock: 5,
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
      });

      const result = await productService.validateCartItems([
        { id: 'product-1', quantity: 1 },
        { id: 'product-1', quantity: 2 },
      ]);

      expect(result).toEqual([
        {
          id: 'product-1',
          productId: 'product-1',
          quantity: 3,
          name: 'Tourmaline Pendant',
          description: 'A protective pendant',
          imageBase64: null,
          priceCents: 2125,
          customBlendEssenceIds: null,
        },
      ]);
      expect(productRepository.findByIdWithStock).toHaveBeenCalledWith(
        'product-1',
      );
    });

    test('validates custom blends against their selected essence stock', async () => {
      vi.mocked(productRepository.findByIdWithStock).mockImplementation(
        async (id) => {
          const productsById: Record<
            string,
            {
              stock: number;
              name: string;
              description: string;
              priceCents: number;
            }
          > = {
            'essence-1': {
              stock: 5,
              name: 'Olive Essence',
              description: 'Olive essence',
              priceCents: 1200,
            },
            'essence-2': {
              stock: 5,
              name: 'Aspen Essence',
              description: 'Aspen essence',
              priceCents: 1300,
            },
          };

          return productsById[id] ?? null;
        },
      );

      const result = await productService.validateCartItems([
        {
          id: 'custom-blend',
          quantity: 1,
          customBlend: {
            base: 'water',
            essenceIds: ['essence-1', 'essence-2'],
          },
        },
      ]);

      expect(result).toEqual([
        {
          id: 'custom-blend',
          productId: null,
          quantity: 1,
          name: 'Custom Blend (Olive Essence, Aspen Essence)',
          description: 'Base: water; Essences: Olive Essence, Aspen Essence',
          priceCents: 1999,
          imageBase64: '/images/custom-blend.jpg',
          customBlendEssenceIds: ['essence-1', 'essence-2'],
        },
      ]);
      expect(productRepository.findByIdWithStock).toHaveBeenCalledWith(
        'essence-1',
      );
      expect(productRepository.findByIdWithStock).toHaveBeenCalledWith(
        'essence-2',
      );
      expect(productRepository.findByIdWithStock).not.toHaveBeenCalledWith(
        'custom-blend',
      );
    });

    test('rejects a cart quantity above current stock', async () => {
      vi.mocked(productRepository.findByIdWithStock).mockResolvedValue({
        stock: 2,
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
        priceCents: 2125,
      });

      await expect(
        productService.validateCartItems([{ id: 'product-1', quantity: 3 }]),
      ).rejects.toThrow(InsufficientStockError);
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

      await productService.create({ ...productData, stock: 5 }, 'en');

      expect(productRepository.create).toHaveBeenCalledWith({
        ...productData,
        stock: 5,
      });
      expect(translationService.saveTranslations).toHaveBeenCalledWith(
        'product-1',
        translations,
      );
    });

    test('throws ProductNameAlreadyExistsError when the name is taken', async () => {
      vi.mocked(productRepository.create).mockResolvedValue(undefined);

      await expect(
        productService.create({ ...productData, stock: 5 }, 'en'),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(translationService.saveTranslations).not.toHaveBeenCalled();
    });

    test('saves nothing when the translation fails', async () => {
      vi.mocked(translationService.translateFields).mockRejectedValue(
        new Error('Translation is not available'),
      );

      await expect(
        productService.create({ ...productData, stock: 5 }, 'en'),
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
      await productService.update('product-1', productData, 'en');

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
        productService.update('product-1', productData, 'en'),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(productRepository.update).not.toHaveBeenCalled();
    });

    test('saves nothing when the translation fails', async () => {
      vi.mocked(translationService.translateFields).mockRejectedValue(
        new Error('Translation is not available'),
      );

      await expect(
        productService.update('product-1', productData, 'en'),
      ).rejects.toThrow('Translation is not available');
      expect(productRepository.update).not.toHaveBeenCalled();
    });

    test('throws ProductNotFoundError when the product is missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(
        productService.update('missing', productData, 'en'),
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

  describe('delete', () => {
    test('deletes a product that has no orders', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.hasOrders).mockResolvedValue(false);
      vi.mocked(productRepository.delete).mockResolvedValue(buildProduct());

      const result = await productService.delete('product-1', 'en');

      expect(result.id).toBe('product-1');
      expect(translationService.deleteTranslations).toHaveBeenCalledTimes(1);
      expect(productRepository.delete).toHaveBeenCalledWith('product-1');
    });

    test('throws ProductHasOrdersError and does not delete', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());
      vi.mocked(productRepository.hasOrders).mockResolvedValue(true);

      await expect(productService.delete('product-1', 'en')).rejects.toThrow(
        ProductHasOrdersError,
      );

      expect(productRepository.delete).not.toHaveBeenCalled();
      expect(translationService.deleteTranslations).not.toHaveBeenCalled();
    });

    test('throws ProductNotFoundError when the product is missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(productService.delete('missing', 'en')).rejects.toThrow(
        ProductNotFoundError,
      );
    });
  });
});
