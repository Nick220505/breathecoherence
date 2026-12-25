import { beforeEach, describe, expect, test, vi } from 'vitest';

import { translate } from '@/lib/translation';

import { translationRepository } from './repository';
import { translationService } from './service';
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
      expect(result[0]?.name).toBe('Producto');
      expect(result[1]?.name).toBe('Otro');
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

      expect(result[0]?.name).toBe('Producto');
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

  describe('getChangedFields', () => {
    test('returns only the texts that are different', () => {
      const entity = { id: '1', name: 'Product', description: 'Description' };

      const result = translationService.getChangedFields(
        entity,
        { name: 'Product', description: 'New description', stock: 3 },
        mockConfig,
      );

      expect(result).toEqual({ description: 'New description' });
    });

    test('ignores spaces around the stored text', () => {
      const entity = { id: '1', name: ' Product ', description: 'Description' };

      const result = translationService.getChangedFields(
        entity,
        { name: 'Product', description: 'Description' },
        mockConfig,
      );

      expect(result).toEqual({});
    });
  });

  describe('translateFields', () => {
    test('translates the default locale texts to every other locale', async () => {
      const data = { name: 'Product', description: 'Description' };
      vi.mocked(translate)
        .mockResolvedValueOnce(['Producto', 'Descripción'])
        .mockResolvedValueOnce(['Produit', 'La description']);

      const result = await translationService.translateFields(
        data,
        'en',
        mockConfig,
      );

      expect(result.defaultLocaleData).toEqual(data);
      expect(result.translations).toEqual([
        {
          entityType: 'Product',
          locale: 'es',
          field: 'name',
          value: 'Producto',
        },
        {
          entityType: 'Product',
          locale: 'es',
          field: 'description',
          value: 'Descripción',
        },
        {
          entityType: 'Product',
          locale: 'fr',
          field: 'name',
          value: 'Produit',
        },
        {
          entityType: 'Product',
          locale: 'fr',
          field: 'description',
          value: 'La description',
        },
      ]);
    });

    test('keeps the text as written in the language of the person', async () => {
      vi.mocked(translate)
        .mockResolvedValueOnce(['Product'])
        .mockResolvedValueOnce(['Produit']);

      const result = await translationService.translateFields(
        { name: 'Producto' },
        'es',
        mockConfig,
      );

      expect(result.defaultLocaleData).toEqual({ name: 'Product' });
      expect(result.translations.map(({ value }) => value)).toEqual([
        'Producto',
        'Produit',
      ]);
      expect(translate).toHaveBeenNthCalledWith(1, ['Producto'], 'en');
      expect(translate).toHaveBeenNthCalledWith(2, ['Product'], 'fr');
    });

    test('does not call the translator without texts', async () => {
      const result = await translationService.translateFields(
        { otherField: 'value' },
        'es',
        mockConfig,
      );

      expect(result).toEqual({ defaultLocaleData: {}, translations: [] });
      expect(translate).not.toHaveBeenCalled();
    });
  });

  describe('saveTranslations', () => {
    const translation = {
      entityType: 'Product',
      locale: 'es',
      field: 'name',
      value: 'Producto',
    };

    test('saves every translation of the entity in one write', async () => {
      await translationService.saveTranslations('entity-1', [translation]);

      expect(translationRepository.upsertMany).toHaveBeenCalledExactlyOnceWith([
        { ...translation, entityId: 'entity-1' },
      ]);
    });

    test('writes nothing without translations', async () => {
      await translationService.saveTranslations('entity-1', []);

      expect(translationRepository.upsertMany).not.toHaveBeenCalled();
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
