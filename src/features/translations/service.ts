import 'server-only';
import { routing } from '@/i18n/routing';
import { getFirst } from '@/lib/get-first';
import { translate } from '@/lib/translation';

import { translationRepository } from './repository';
import type {
  TranslatableEntity,
  TranslatableFields,
  TranslatedField,
  TranslatedFields,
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

const translateValues = async (
  fields: TranslatableFields,
  targetLocale: string,
): Promise<TranslatableFields> => {
  const translatedValues = await translate(Object.values(fields), targetLocale);
  return Object.fromEntries(
    Object.keys(fields).map((field, index) => {
      const translatedValue = translatedValues[index];
      if (translatedValue === undefined)
        throw new Error('A text was not translated');
      return [field, translatedValue];
    }),
  );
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
    const translatedEntities = await this.getTranslatedEntities(
      [entity],
      locale,
      config,
    );
    return getFirst(translatedEntities);
  },

  getChangedFields(
    currentEntity: TranslatableEntity,
    data: Record<string, unknown>,
    config: TranslationConfig,
  ): TranslatableFields {
    const currentFields = extractTranslatableFields(currentEntity, config);
    const changedFields = Object.entries(
      extractTranslatableFields(data, config),
    ).filter(([field, value]) => value !== currentFields[field]?.trim());
    return Object.fromEntries(changedFields);
  },

  async translateFields(
    data: Record<string, unknown>,
    sourceLocale: string,
    config: TranslationConfig,
  ): Promise<TranslatedFields> {
    const sourceFields = extractTranslatableFields(data, config);
    if (Object.keys(sourceFields).length === 0)
      return { defaultLocaleData: {}, translations: [] };

    const defaultLocaleData =
      sourceLocale === routing.defaultLocale
        ? sourceFields
        : await translateValues(sourceFields, routing.defaultLocale);
    const translations: TranslatedField[] = [];

    for (const locale of routing.locales) {
      if (locale === routing.defaultLocale) continue;

      const localeFields =
        locale === sourceLocale
          ? sourceFields
          : await translateValues(defaultLocaleData, locale);
      for (const [field, value] of Object.entries(localeFields)) {
        translations.push({
          entityType: config.entityType,
          locale,
          field,
          value,
        });
      }
    }

    return { defaultLocaleData, translations };
  },

  async saveTranslations(
    entityId: string,
    translations: TranslatedField[],
  ): Promise<void> {
    if (translations.length === 0) return;

    await translationRepository.upsertMany(
      translations.map((translation) => ({ ...translation, entityId })),
    );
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
