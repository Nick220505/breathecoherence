import { beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';

import {
  InsufficientStockError,
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
} from './errors';
import { productRepository } from './repository';
import type { Product } from './schema';
import { productService } from './service';
import type { ProductWithCategory } from './types';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  productRepository: {
    findMany: vi.fn(),
    findCatalog: vi.fn(),
    findByCategory: vi.fn(),
    findStockLevels: vi.fn(),
    findLowStock: vi.fn(),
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
    getDefaultLocaleData: vi.fn(),
    createTranslations: vi.fn(),
    updateTranslations: vi.fn(),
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
  imageBase64: 'data:image/png;base64,AAAA',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  categoryId: 'category-1',
  category,
  ...overrides,
});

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

  describe('getByCategory', () => {
    test('returns products for the given category name', async () => {
      vi.mocked(productRepository.findByCategory).mockResolvedValue([
        buildProduct(),
      ]);

      const result = await productService.getByCategory(
        'Sacred Geometry',
        'en',
      );

      expect(result).toHaveLength(1);
      expect(productRepository.findByCategory).toHaveBeenCalledWith(
        'Sacred Geometry',
      );
    });
  });

  describe('getById', () => {
    test('returns the product when found', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(buildProduct());

      const result = await productService.getById('product-1', 'en');

      expect(result.id).toBe('product-1');
      expect(productRepository.findById).toHaveBeenCalledWith('product-1');
    });

    describe('getLowStock', () => {
      test('returns products at or below the minimum stock threshold', async () => {
        const lowStockProducts = [
          {
            id: 'product-1',
            name: 'Tourmaline Pendant',
            stock: 5,
            updatedAt: new Date('2026-01-03T00:00:00Z'),
          },
        ];
        vi.mocked(productRepository.findLowStock).mockResolvedValue(
          lowStockProducts,
        );

        const result = await productService.getLowStock();

        expect(result).toEqual(lowStockProducts);
        expect(productRepository.findLowStock).toHaveBeenCalledTimes(1);
      });
    });

    test('throws ProductNotFoundError when missing', async () => {
      vi.mocked(productRepository.findById).mockResolvedValue(undefined);

      await expect(productService.getById('missing', 'en')).rejects.toThrow(
        ProductNotFoundError,
      );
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
        { id: 'product-1', name: 'Tourmaline Pendant', stock: 2 },
        { id: 'product-2', name: 'Rose Quartz Bracelet', stock: 7 },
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
    test('creates the product and its translations', async () => {
      const created: Product = buildProduct();
      vi.mocked(productRepository.create).mockResolvedValue(created);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
      });

      await productService.create(
        {
          name: 'Tourmaline Pendant',
          description: 'A protective pendant',
          priceCents: 2125,
          stock: 5,
          imageBase64: null,
          categoryId: 'category-1',
        },
        'en',
      );

      expect(productRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Tourmaline Pendant',
          categoryId: 'category-1',
          stock: 5,
        }),
      );
      expect(translationService.createTranslations).toHaveBeenCalledTimes(1);
    });

    test('throws ProductNameAlreadyExistsError when the name is taken', async () => {
      vi.mocked(productRepository.create).mockResolvedValue(undefined);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
      });

      await expect(
        productService.create(
          {
            name: 'Tourmaline Pendant',
            description: 'A protective pendant',
            priceCents: 2125,
            stock: 5,
            imageBase64: null,
            categoryId: 'category-1',
          },
          'en',
        ),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(translationService.createTranslations).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    test('updates the product and its translations', async () => {
      const updated: Product = buildProduct({ stock: 9 });
      vi.mocked(productRepository.update).mockResolvedValue(updated);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
      });

      await productService.update(
        'product-1',
        {
          name: 'Tourmaline Pendant',
          description: 'A protective pendant',
          priceCents: 2125,
          stock: 9,
          imageBase64: null,
          categoryId: 'category-1',
        },
        'en',
      );

      expect(productRepository.update).toHaveBeenCalledWith(
        'product-1',
        expect.objectContaining({ stock: 9 }),
      );
      expect(translationService.updateTranslations).toHaveBeenCalledTimes(1);
    });

    test('throws ProductNameAlreadyExistsError when another product has the name', async () => {
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Tourmaline Pendant',
        description: 'A protective pendant',
      });
      vi.mocked(productRepository.findByName).mockResolvedValue(buildProduct());

      await expect(
        productService.update(
          'product-2',
          {
            name: 'Tourmaline Pendant',
            description: 'A protective pendant',
            priceCents: 2125,
            stock: 5,
            imageBase64: null,
            categoryId: 'category-1',
          },
          'en',
        ),
      ).rejects.toThrow(ProductNameAlreadyExistsError);
      expect(productRepository.update).not.toHaveBeenCalled();
      expect(translationService.updateTranslations).not.toHaveBeenCalled();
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

  describe('update', () => {
    test('throws ProductNotFoundError and skips translations when the product is missing', async () => {
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Name',
        description: 'Description',
      });
      vi.mocked(productRepository.findByName).mockResolvedValue(undefined);
      vi.mocked(productRepository.update).mockResolvedValue(undefined);

      await expect(
        productService.update(
          'missing',
          {
            name: 'Name',
            description: 'Description',
            priceCents: 1000,
            stock: 1,
            imageBase64: null,
            categoryId: 'category-1',
          },
          'en',
        ),
      ).rejects.toThrow(ProductNotFoundError);
      expect(translationService.updateTranslations).not.toHaveBeenCalled();
    });
  });
});
