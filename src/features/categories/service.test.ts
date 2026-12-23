import { beforeEach, describe, expect, test, vi } from 'vitest';

import { translationService } from '@/features/translations/service';

import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from './errors';
import { categoryRepository } from './repository';
import type { Category } from './schema';
import { categoryService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('./repository');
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

const buildCategory = (overrides: Partial<Category> = {}): Category => ({
  id: 'cat-1',
  name: 'Electronics',
  description: 'Electronic devices and accessories',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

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
      expect(result[0].id).toBe('cat-1');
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

      const [category] = await categoryService.getAll('es');

      expect(category.name).toBe('Geometría sagrada');
      expect(category.defaultName).toBe(buildCategory().name);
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
    test('creates the category and its translations', async () => {
      const created: Category = buildCategory();
      vi.mocked(categoryRepository.create).mockResolvedValue(created);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Electronics',
        description: 'Electronic devices and accessories',
      });

      await categoryService.create(
        {
          name: 'Electronics',
          description: 'Electronic devices and accessories',
        },
        'en',
      );

      expect(categoryRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Electronics',
          description: 'Electronic devices and accessories',
        }),
      );
      expect(translationService.createTranslations).toHaveBeenCalledTimes(1);
    });

    test('throws CategoryNameAlreadyExistsError when the name is taken', async () => {
      vi.mocked(categoryRepository.create).mockResolvedValue(undefined);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Electronics',
        description: 'Electronic devices and accessories',
      });

      await expect(
        categoryService.create(
          {
            name: 'Electronics',
            description: 'Electronic devices and accessories',
          },
          'en',
        ),
      ).rejects.toThrow(CategoryNameAlreadyExistsError);
      expect(translationService.createTranslations).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    test('updates the category and its translations', async () => {
      const updated: Category = buildCategory({
        name: 'Updated Electronics',
      });
      vi.mocked(categoryRepository.update).mockResolvedValue(updated);
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Updated Electronics',
        description: 'Updated description',
      });

      await categoryService.update(
        'cat-1',
        {
          name: 'Updated Electronics',
          description: 'Updated description',
        },
        'en',
      );

      expect(categoryRepository.update).toHaveBeenCalledWith(
        'cat-1',
        expect.objectContaining({
          name: 'Updated Electronics',
        }),
      );
      expect(translationService.updateTranslations).toHaveBeenCalledTimes(1);
    });

    test('throws CategoryNameAlreadyExistsError when another category has the name', async () => {
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Updated Electronics',
        description: 'Updated description',
      });
      vi.mocked(categoryRepository.findByName).mockResolvedValue(
        buildCategory(),
      );

      await expect(
        categoryService.update(
          'cat-2',
          {
            name: 'Updated Electronics',
            description: 'Updated description',
          },
          'en',
        ),
      ).rejects.toThrow(CategoryNameAlreadyExistsError);
      expect(categoryRepository.update).not.toHaveBeenCalled();
      expect(translationService.updateTranslations).not.toHaveBeenCalled();
    });

    test('throws CategoryNotFoundError when category is missing', async () => {
      vi.mocked(translationService.getDefaultLocaleData).mockResolvedValue({
        name: 'Name',
        description: 'Description',
      });
      vi.mocked(categoryRepository.findByName).mockResolvedValue(undefined);
      vi.mocked(categoryRepository.update).mockResolvedValue(undefined);

      await expect(
        categoryService.update(
          'missing',
          {
            name: 'Name',
            description: 'Description',
          },
          'en',
        ),
      ).rejects.toThrow(CategoryNotFoundError);
      expect(translationService.updateTranslations).not.toHaveBeenCalled();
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
