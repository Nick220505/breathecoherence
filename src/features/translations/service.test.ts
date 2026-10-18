import { beforeEach, describe, expect, test, vi } from 'vitest';

import { translate } from '@/lib/translation';

import { translationService } from './service';
import { translationRepository } from './repository';
import type { TranslationConfig } from './types';

vi.mock('server-only', () => ({}));
vi.mock('./repository');
vi.mock('@/lib/translation', () => ({
  translate: vi.fn(),
}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es', 'fr'],
  },
}));

const mockConfig: TranslationConfig = {
  entityType: 'Product',
  translatableFields: ['name', 'description'],
};

describe('TranslationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getTranslatedEntities', () => {
    test('returns entities unchanged for default locale', async () => {
      const entities = [
        { id: '1', name: 'Product', description: 'Description' },
        { id: '2', name: 'Other', description: 'Other description' },
      ];

      const result = await translationService.getTranslatedEntities(
        entities,
        'en',
        mockConfig,
      );

      expect(result).toEqual(entities);
      expect(translationRepository.findManyByEntities).not.toHaveBeenCalled();
    });

    test('returns no entities without querying when the list is empty', async () => {
      const result = await translationService.getTranslatedEntities(
        [],
        'es',
        mockConfig,
      );

      expect(result).toEqual([]);
      expect(translationRepository.findManyByEntities).not.toHaveBeenCalled();
    });

    test('fetches the translations of every entity in a single query', async () => {
      const entities = [
        { id: '1', name: 'Product', description: 'Description' },
        { id: '2', name: 'Other', description: 'Other description' },
      ];
      const translations = [
        {
          id: 'trans-1',
          field: 'name',
          value: 'Producto',
          locale: 'es',
          entityType: 'Product',
          entityId: '1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'trans-2',
          field: 'name',
          value: 'Otro',
          locale: 'es',
          entityType: 'Product',
          entityId: '2',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(translationRepository.findManyByEntities).mockResolvedValue(
        translations,
      );

      const result = await translationService.getTranslatedEntities(
        entities,
        'es',
        mockConfig,
      );

      expect(translationRepository.findManyByEntities).toHaveBeenCalledTimes(1);
      expect(translationRepository.findManyByEntities).toHaveBeenCalledWith({
        entityType: 'Product',
        entityIds: ['1', '2'],
        locale: 'es',
      });
      expect(result[0].name).toBe('Producto');
      expect(result[1].name).toBe('Otro');
    });

    test('returns entities without translations unchanged', async () => {
      const entities = [
        { id: '1', name: 'Product', description: 'Description' },
        { id: '2', name: 'Other', description: 'Other description' },
      ];
      const translations = [
        {
          id: 'trans-1',
          field: 'name',
          value: 'Producto',
          locale: 'es',
          entityType: 'Product',
          entityId: '1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(translationRepository.findManyByEntities).mockResolvedValue(
        translations,
      );

      const result = await translationService.getTranslatedEntities(
        entities,
        'es',
        mockConfig,
      );

      expect(result[0].name).toBe('Producto');
      expect(result[1]).toEqual(entities[1]);
    });
  });

  describe('getTranslatedEntity', () => {
    test('returns entity unchanged for default locale', async () => {
      const entity = { id: '1', name: 'Product', description: 'Description' };

      const result = await translationService.getTranslatedEntity(
        entity,
        'en',
        mockConfig,
      );

      expect(result).toEqual(entity);
      expect(translationRepository.findManyByEntities).not.toHaveBeenCalled();
    });

    test('applies translations for non-default locale', async () => {
      const entity = { id: '1', name: 'Product', description: 'Description' };
      const translations = [
        {
          id: 'trans-1',
          field: 'name',
          value: 'Producto',
          locale: 'es',
          entityType: 'Product',
          entityId: '1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(translationRepository.findManyByEntities).mockResolvedValue(
        translations,
      );

      const result = await translationService.getTranslatedEntity(
        entity,
        'es',
        mockConfig,
      );

      expect(result.name).toBe('Producto');
      expect(result.description).toBe('Description');
    });

    test('returns entity unchanged when no translations exist', async () => {
      const entity = { id: '1', name: 'Product', description: 'Description' };

      vi.mocked(translationRepository.findManyByEntities).mockResolvedValue([]);

      const result = await translationService.getTranslatedEntity(
        entity,
        'es',
        mockConfig,
      );

      expect(result).toEqual(entity);
    });

    test('filters translations to only include configured fields', async () => {
      const entity = { id: '1', name: 'Product', description: 'Description' };
      const translations = [
        {
          id: 'trans-1',
          field: 'name',
          value: 'Producto',
          locale: 'es',
          entityType: 'Product',
          entityId: '1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'trans-2',
          field: 'unknownField',
          value: 'Unknown',
          locale: 'es',
          entityType: 'Product',
          entityId: '1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(translationRepository.findManyByEntities).mockResolvedValue(
        translations,
      );

      const result = await translationService.getTranslatedEntity(
        entity,
        'es',
        mockConfig,
      );

      expect(result.name).toBe('Producto');
      expect('unknownField' in result).toBe(false);
    });
  });

  describe('getDefaultLocaleData', () => {
    test('returns data unchanged for default locale', async () => {
      const data = { name: 'Product', description: 'Description' };

      const result = await translationService.getDefaultLocaleData(
        data,
        'en',
        mockConfig,
      );

      expect(result).toEqual(data);
      expect(translate).not.toHaveBeenCalled();
    });

    test('translates data to default locale for non-default source', async () => {
      const data = { name: 'Producto', description: 'Descripción' };

      vi.mocked(translate)
        .mockResolvedValueOnce('Product')
        .mockResolvedValueOnce('Description');

      const result = await translationService.getDefaultLocaleData(
        data,
        'es',
        mockConfig,
      );

      expect(result.name).toBe('Product');
      expect(result.description).toBe('Description');
      expect(translate).toHaveBeenCalledTimes(2);
    });
  });

  describe('getTranslatedValue', () => {
    test('returns value unchanged when locales match', async () => {
      const result = await translationService.getTranslatedValue(
        'Hello',
        'en',
        'en',
      );

      expect(result).toBe('Hello');
      expect(translate).not.toHaveBeenCalled();
    });

    test('translates from source to target locale', async () => {
      vi.mocked(translate)
        .mockResolvedValueOnce('Hello')
        .mockResolvedValueOnce('Bonjour');

      const result = await translationService.getTranslatedValue(
        'Hola',
        'es',
        'fr',
      );

      expect(result).toBe('Bonjour');
      expect(translate).toHaveBeenCalledTimes(2);
    });

    test('translates directly from default locale', async () => {
      vi.mocked(translate).mockResolvedValueOnce('Hola');

      const result = await translationService.getTranslatedValue(
        'Hello',
        'en',
        'es',
      );

      expect(result).toBe('Hola');
      expect(translate).toHaveBeenCalledTimes(1);
    });
  });

  describe('createTranslations', () => {
    test('creates translations for all non-default locales', async () => {
      const data = { name: 'Product', description: 'Description' };

      vi.mocked(translate)
        .mockResolvedValue('Producto')
        .mockResolvedValue('Descripción')
        .mockResolvedValue('Produit')
        .mockResolvedValue('Description');

      await translationService.createTranslations(
        'entity-1',
        data,
        'en',
        mockConfig,
      );

      expect(translationRepository.createMany).toHaveBeenCalled();
    });

    test('skips creation when no translatable data', async () => {
      const data = { otherField: 'value' };

      await translationService.createTranslations(
        'entity-1',
        data,
        'en',
        mockConfig,
      );

      expect(translationRepository.createMany).not.toHaveBeenCalled();
    });
  });

  describe('updateTranslations', () => {
    test('updates translations for all non-default locales', async () => {
      const data = { name: 'Updated Product' };

      vi.mocked(translate)
        .mockResolvedValue('Producto Actualizado')
        .mockResolvedValue('Produit Mis à Jour');

      await translationService.updateTranslations(
        'entity-1',
        data,
        'en',
        mockConfig,
      );

      expect(translationRepository.upsert).toHaveBeenCalledTimes(2);
    });

    test('skips update when no translatable fields', async () => {
      const data = { otherField: 'value' };

      await translationService.updateTranslations(
        'entity-1',
        data,
        'en',
        mockConfig,
      );

      expect(translationRepository.upsert).not.toHaveBeenCalled();
    });
  });

  describe('deleteTranslations', () => {
    test('deletes all translations for entity', async () => {
      await translationService.deleteTranslations('entity-1', mockConfig);

      expect(translationRepository.deleteMany).toHaveBeenCalledWith({
        entityType: 'Product',
        entityId: 'entity-1',
      });
    });
  });
});
