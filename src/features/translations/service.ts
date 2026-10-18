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
  async getTranslatedEntity<T extends TranslatableEntity>(
    entity: T,
    locale: string,
    config: TranslationConfig,
  ): Promise<T> {
    if (locale === routing.defaultLocale) return entity;

    const translations = await translationRepository.findMany({
      entityType: config.entityType,
      entityId: entity.id,
      locale,
    });

    if (translations.length === 0) return entity;

    const translatedFields: TranslatableFields = Object.fromEntries(
      translations
        .filter(({ field }) => config.translatableFields.includes(field))
        .map(({ field, value }) => [field, value]),
    );
    const translatedEntity = { ...entity, ...translatedFields };

    return translatedEntity;
  },

  async getDefaultLocaleData(
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<TranslatableFields> {
    const translatableData = extractTranslatableFields(data, config);

    if (sourceLocale === routing.defaultLocale) return translatableData;

    const defaultLocaleData = { ...translatableData };

    for (const field of config.translatableFields) {
      const fieldValue = translatableData[field];
      if (typeof fieldValue === 'string') {
        defaultLocaleData[field] = await translate(
          fieldValue,
          routing.defaultLocale,
        );
      }
    }

    return defaultLocaleData;
  },

  async getTranslatedValue(
    fieldValue: string,
    sourceLocale: string,
    targetLocale: string,
  ): Promise<string> {
    if (targetLocale === sourceLocale) return fieldValue;

    const sourceValue =
      sourceLocale === routing.defaultLocale
        ? fieldValue
        : await translate(fieldValue, routing.defaultLocale);

    const translatedValue = await translate(sourceValue, targetLocale);
    return translatedValue;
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
    const translations: TranslationInsert[] = [];

    for (const field of config.translatableFields) {
      const fieldValue = data[field];
      if (typeof fieldValue !== 'string') continue;

      const translatedValue = await this.getTranslatedValue(
        fieldValue,
        sourceLocale,
        targetLocale,
      );

      translations.push({
        entityType: config.entityType,
        entityId,
        locale: targetLocale,
        field,
        value: translatedValue,
      });
    }

    return translations;
  },

  async updateTranslations(
    entityId: string,
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<void> {
    const translatableData = extractTranslatableFields(data, config);
    const updatedFields = Object.keys(translatableData);

    if (updatedFields.length === 0) return;

    await this.processLocaleUpdates(
      entityId,
      translatableData,
      sourceLocale,
      config,
      updatedFields,
    );
  },

  async processLocaleUpdates(
    entityId: string,
    data: TranslatableFields,
    sourceLocale: string,
    config: TranslationConfig,
    updatedFields: string[],
  ): Promise<void> {
    for (const targetLocale of routing.locales) {
      if (targetLocale === routing.defaultLocale) continue;

      await this.updateLocaleFields(
        entityId,
        data,
        sourceLocale,
        targetLocale,
        config,
        updatedFields,
      );
    }
  },

  async updateLocaleFields(
    entityId: string,
    data: TranslatableFields,
    sourceLocale: string,
    targetLocale: string,
    config: TranslationConfig,
    updatedFields: string[],
  ): Promise<void> {
    for (const field of updatedFields) {
      const fieldValue = data[field];
      if (typeof fieldValue !== 'string') continue;

      const translatedValue = await this.getTranslatedValue(
        fieldValue,
        sourceLocale,
        targetLocale,
      );

      await translationRepository.upsert({
        entityType: config.entityType,
        entityId,
        locale: targetLocale,
        field,
        value: translatedValue,
      });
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
