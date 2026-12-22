import 'server-only';

import { routing } from '@/i18n/routing';
import { translate } from '@/lib/translation';

import { translationRepository } from './repository';
import type { TranslationInsert } from './schema';
import type {
  TranslatableEntity,
  TranslatableFields,
  TranslationConfig,
} from './types';

const extractTranslatableFields = (
  data: Record<string, unknown>,
  config: TranslationConfig,
): TranslatableFields => {
  const result: TranslatableFields = {};

  for (const field of config.translatableFields) {
    const fieldValue = data[field];
    if (typeof fieldValue === 'string') {
      result[field] = fieldValue;
    }
  }

  return result;
};

export const translationService = {
  async getTranslatedEntities<T extends TranslatableEntity>(
    entities: T[],
    locale: string,
    config: TranslationConfig,
  ): Promise<T[]> {
    if (locale === routing.defaultLocale) return entities;
    if (entities.length === 0) return entities;

    const translations = await translationRepository.findManyByEntities({
      entityType: config.entityType,
      entityIds: entities.map((entity) => entity.id),
      locale,
    });

    if (translations.length === 0) return entities;

    const translationsByEntityId = new Map<string, TranslatableFields>();

    for (const { entityId, field, value } of translations) {
      if (!config.translatableFields.includes(field)) continue;

      const translatedFields = translationsByEntityId.get(entityId) ?? {};
      translatedFields[field] = value;
      translationsByEntityId.set(entityId, translatedFields);
    }

    const translatedEntities = entities.map((entity) => {
      const translatedFields = translationsByEntityId.get(entity.id);
      if (!translatedFields) return entity;

      return { ...entity, ...translatedFields };
    });

    return translatedEntities;
  },

  async getTranslatedEntity<T extends TranslatableEntity>(
    entity: T,
    locale: string,
    config: TranslationConfig,
  ): Promise<T> {
    const [translatedEntity] = await this.getTranslatedEntities(
      [entity],
      locale,
      config,
    );
    return translatedEntity;
  },

  async getDefaultLocaleData(
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<TranslatableFields> {
    const translatableData = extractTranslatableFields(data, config);

    if (sourceLocale === routing.defaultLocale) return translatableData;

    const fields = Object.keys(translatableData);
    if (fields.length === 0) return translatableData;

    const translatedValues = await translate(
      Object.values(translatableData),
      routing.defaultLocale,
    );
    const defaultLocaleData: TranslatableFields = Object.fromEntries(
      fields.map((field, index) => [field, translatedValues[index]]),
    );
    return defaultLocaleData;
  },

  async getTranslatedValues(
    fieldValues: string[],
    sourceLocale: string,
    targetLocale: string,
  ): Promise<string[]> {
    if (targetLocale === sourceLocale) return fieldValues;

    const sourceValues =
      sourceLocale === routing.defaultLocale
        ? fieldValues
        : await translate(fieldValues, routing.defaultLocale);

    const translatedValues = await translate(sourceValues, targetLocale);
    return translatedValues;
  },

  async createTranslations(
    entityId: string,
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<void> {
    const translatableData = extractTranslatableFields(data, config);
    const translationsToCreate = await this.buildTranslations(
      entityId,
      translatableData,
      sourceLocale,
      config,
    );

    if (translationsToCreate.length > 0) {
      await translationRepository.createMany(translationsToCreate);
    }
  },

  async buildTranslations(
    entityId: string,
    data: TranslatableFields,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<TranslationInsert[]> {
    if (Object.keys(data).length === 0) return [];

    const translationsToCreate: TranslationInsert[] = [];

    for (const targetLocale of routing.locales) {
      if (targetLocale === routing.defaultLocale) continue;

      const localeTranslations = await this.buildLocaleTranslations(
        entityId,
        data,
        sourceLocale,
        targetLocale,
        config,
      );
      translationsToCreate.push(...localeTranslations);
    }

    return translationsToCreate;
  },

  async buildLocaleTranslations(
    entityId: string,
    data: TranslatableFields,
    sourceLocale: string,
    targetLocale: string,
    config: TranslationConfig,
  ): Promise<TranslationInsert[]> {
    const translatedValues = await this.getTranslatedValues(
      Object.values(data),
      sourceLocale,
      targetLocale,
    );

    const translations = Object.keys(data).map((field, index) => ({
      entityType: config.entityType,
      entityId,
      locale: targetLocale,
      field,
      value: translatedValues[index],
    }));
    return translations;
  },

  async updateTranslations(
    entityId: string,
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<void> {
    const translatableData = extractTranslatableFields(data, config);
    const translationsToUpdate = await this.buildTranslations(
      entityId,
      translatableData,
      sourceLocale,
      config,
    );

    for (const translation of translationsToUpdate) {
      await translationRepository.upsert(translation);
    }
  },

  async deleteTranslations(
    entityId: string,
    config: TranslationConfig,
  ): Promise<void> {
    await translationRepository.deleteMany({
      entityType: config.entityType,
      entityId,
    });
  },
};
