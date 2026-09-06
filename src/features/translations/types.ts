import type { Translation } from './schema';

export type TranslationInsert = Omit<
  Translation,
  'id' | 'createdAt' | 'updatedAt'
>;

export type TranslationConfig = {
  entityType: string;
  translatableFields: string[];
};

export type TranslatableFields = Record<string, string>;
