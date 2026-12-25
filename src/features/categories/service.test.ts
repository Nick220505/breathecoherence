import { cacheTag, revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { translationService } from '@/features/translations/service';
import { getFirst } from '@/lib/get-first';

import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from './errors';
import { categoryRepository } from './repository';
import type { Category } from './schema';
import { categoryService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock('./repository');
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

const buildCategory = (overrides: Partial<Category> = {}): Category => ({
  id: 'cat-1',
  name: 'Electronics',
  description: 'Electronic devices and accessories',
  slug: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

const categoryData = {
  name: 'Electronics',
  description: 'Electronic devices and accessories',
};

describe('CategoryService', () => {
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
    test('returns translated categories', async () => {
      vi.mocked(categoryRepository.findMany).mockResolvedValue([
        buildCategory(),
      ]);

      const result = await categoryService.getAll('en');

      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe('cat-1');
      expect(categoryRepository.findMany).toHaveBeenCalledTimes(1);
      expect(translationService.getTranslatedEntities).toHaveBeenCalledTimes(1);
    });
  });

  describe('getAll in another language', () => {
    test('keeps the default name next to the translated one', async () => {
      vi.mocked(categoryRepository.findMany).mockResolvedValue([
        buildCategory(),
      ]);
      vi.mocked(translationService.getTranslatedEntities).mockResolvedValue([
        { ...buildCategory(), name: 'Geometría sagrada' },
      ]);

      const category = getFirst(await categoryService.getAll('es'));

      expect(category.name).toBe('Geometría sagrada');
      expect(category.defaultName).toBe(buildCategory().name);
    });
  });

  describe('getAllCached', () => {
    test('keeps the categories until the catalog changes', async () => {
      vi.mocked(categoryRepository.findMany).mockResolvedValue([
        buildCategory(),
      ]);

      const result = await categoryService.getAllCached('en');

      expect(result).toEqual([
        { ...buildCategory(), defaultName: 'Electronics' },
      ]);
      expect(cacheTag).toHaveBeenCalledWith('catalog');
    });
  });

  describe('saved categories of the store', () => {
    beforeEach(() => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(buildCategory());
      vi.mocked(translationService.getChangedFields).mockReturnValue({
        name: 'Books',
      });
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name: 'Books' },
        translations: [],
      });
      vi.mocked(categoryRepository.findByName).mockResolvedValue(undefined);
      vi.mocked(categoryRepository.create).mockResolvedValue(buildCategory());
      vi.mocked(categoryRepository.update).mockResolvedValue(buildCategory());
      vi.mocked(categoryRepository.hasProducts).mockResolvedValue(false);
    });

    test.each([
      ['create', () => categoryService.create(categoryData, 'en')],
      ['update', () => categoryService.update('cat-1', categoryData, 'en')],
      ['delete', () => categoryService.delete('cat-1', 'en')],
    ])('%s replaces them at once', async (_method, changeCategory) => {
      await changeCategory();

      expect(revalidateTag).toHaveBeenCalledExactlyOnceWith('catalog', {
        expire: 0,
      });
    });

    test('stay the same when nothing was saved', async () => {
      vi.mocked(categoryRepository.hasProducts).mockResolvedValue(true);

      await expect(categoryService.delete('cat-1', 'en')).rejects.toThrow(
        CategoryHasProductsError,
      );

      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe('getCount', () => {
    test('returns category count', async () => {
      vi.mocked(categoryRepository.count).mockResolvedValue(5);

      const result = await categoryService.getCount();
      expect(result).toBe(5);
      expect(categoryRepository.count).toHaveBeenCalledTimes(1);
    });
  });

  describe('getById', () => {
    test('returns the category when found', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(buildCategory());

      const result = await categoryService.getById('cat-1', 'en');

      expect(result.id).toBe('cat-1');
      expect(categoryRepository.findById).toHaveBeenCalledWith('cat-1');
      expect(translationService.getTranslatedEntity).toHaveBeenCalledTimes(1);
    });

    test('throws CategoryNotFoundError when missing', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(undefined);

      await expect(categoryService.getById('missing', 'en')).rejects.toThrow(
        CategoryNotFoundError,
      );
    });
  });

  describe('create', () => {
    const translations = [
      {
        entityType: 'Category',
        locale: 'es',
        field: 'name',
        value: 'Electrónica',
      },
    ];
    const mockDefaultName = (name: string) =>
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name, description: categoryData.description },
        translations,
      });

    test('creates the category and its translations', async () => {
      mockDefaultName('Electronics');
      vi.mocked(categoryRepository.create).mockResolvedValue(buildCategory());

      await categoryService.create(categoryData, 'en');

      expect(categoryRepository.create).toHaveBeenCalledWith({
        ...categoryData,
        slug: null,
      });
      expect(translationService.saveTranslations).toHaveBeenCalledWith(
        'cat-1',
        translations,
      );
    });

    test('identifies a main category by its default name', async () => {
      mockDefaultName('Flower Essence');
      vi.mocked(categoryRepository.findBySlug).mockResolvedValue(undefined);
      vi.mocked(categoryRepository.create).mockResolvedValue(buildCategory());

      await categoryService.create(
        { ...categoryData, name: 'Esencia floral' },
        'es',
      );

      expect(categoryRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'flower-essence' }),
      );
    });

    test('leaves the slug empty when another category already has it', async () => {
      mockDefaultName('Flower Essence');
      vi.mocked(categoryRepository.findBySlug).mockResolvedValue(
        buildCategory({ slug: 'flower-essence' }),
      );
      vi.mocked(categoryRepository.create).mockResolvedValue(buildCategory());

      await categoryService.create(categoryData, 'en');

      expect(categoryRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: null }),
      );
    });

    test('throws CategoryNameAlreadyExistsError when the name is taken', async () => {
      mockDefaultName('Electronics');
      vi.mocked(categoryRepository.create).mockResolvedValue(undefined);

      await expect(categoryService.create(categoryData, 'en')).rejects.toThrow(
        CategoryNameAlreadyExistsError,
      );
      expect(translationService.saveTranslations).not.toHaveBeenCalled();
    });

    test('saves nothing when the translation fails', async () => {
      vi.mocked(translationService.translateFields).mockRejectedValue(
        new Error('Translation is not available'),
      );

      await expect(categoryService.create(categoryData, 'en')).rejects.toThrow(
        'Translation is not available',
      );
      expect(categoryRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    beforeEach(() => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(buildCategory());
      vi.mocked(categoryRepository.findByName).mockResolvedValue(undefined);
      vi.mocked(categoryRepository.update).mockResolvedValue(buildCategory());
      vi.mocked(translationService.getChangedFields).mockReturnValue({
        name: 'Gadgets',
      });
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name: 'Gadgets' },
        translations: [],
      });
    });

    test('gives the slug to a main category that did not have it', async () => {
      vi.mocked(categoryRepository.findBySlug).mockResolvedValue(undefined);
      vi.mocked(translationService.translateFields).mockResolvedValue({
        defaultLocaleData: { name: 'Flower Essence' },
        translations: [],
      });

      await categoryService.update(
        'cat-1',
        { ...categoryData, name: 'Flower Essence' },
        'en',
      );

      expect(categoryRepository.update).toHaveBeenCalledWith('cat-1', {
        name: 'Flower Essence',
        slug: 'flower-essence',
      });
    });

    test('writes only the changed text and keeps the slug', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(
        buildCategory({ slug: 'sacred-geometry' }),
      );

      await categoryService.update(
        'cat-1',
        { ...categoryData, name: 'Gadgets' },
        'en',
      );

      expect(translationService.translateFields).toHaveBeenCalledWith(
        { name: 'Gadgets' },
        'en',
        categoryService.translationConfig,
      );
      expect(categoryRepository.update).toHaveBeenCalledWith('cat-1', {
        name: 'Gadgets',
        slug: 'sacred-geometry',
      });
      expect(translationService.saveTranslations).toHaveBeenCalledTimes(1);
    });

    test('writes and translates nothing when no text changed', async () => {
      vi.mocked(translationService.getChangedFields).mockReturnValue({});

      const result = await categoryService.update('cat-1', categoryData, 'en');

      expect(result.id).toBe('cat-1');
      expect(translationService.translateFields).not.toHaveBeenCalled();
      expect(categoryRepository.update).not.toHaveBeenCalled();
    });

    test('throws CategoryNameAlreadyExistsError when another category has the name', async () => {
      vi.mocked(categoryRepository.findByName).mockResolvedValue(
        buildCategory({ id: 'cat-2' }),
      );

      await expect(
        categoryService.update('cat-1', categoryData, 'en'),
      ).rejects.toThrow(CategoryNameAlreadyExistsError);
      expect(categoryRepository.update).not.toHaveBeenCalled();
      expect(translationService.saveTranslations).not.toHaveBeenCalled();
    });

    test('throws CategoryNotFoundError when category is missing', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(undefined);

      await expect(
        categoryService.update('missing', categoryData, 'en'),
      ).rejects.toThrow(CategoryNotFoundError);
      expect(translationService.translateFields).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    test('deletes a category that has no products', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(buildCategory());
      vi.mocked(categoryRepository.hasProducts).mockResolvedValue(false);
      vi.mocked(categoryRepository.delete).mockResolvedValue(buildCategory());

      const result = await categoryService.delete('cat-1', 'en');

      expect(result.id).toBe('cat-1');
      expect(translationService.deleteTranslations).toHaveBeenCalledTimes(1);
      expect(categoryRepository.delete).toHaveBeenCalledWith('cat-1');
    });

    test('throws CategoryHasProductsError and does not delete', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(buildCategory());
      vi.mocked(categoryRepository.hasProducts).mockResolvedValue(true);

      await expect(categoryService.delete('cat-1', 'en')).rejects.toThrow(
        CategoryHasProductsError,
      );

      expect(categoryRepository.delete).not.toHaveBeenCalled();
      expect(translationService.deleteTranslations).not.toHaveBeenCalled();
    });

    test('throws CategoryNotFoundError when the category is missing', async () => {
      vi.mocked(categoryRepository.findById).mockResolvedValue(undefined);

      await expect(categoryService.delete('missing', 'en')).rejects.toThrow(
        CategoryNotFoundError,
      );
    });
  });
});
