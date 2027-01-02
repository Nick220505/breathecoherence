export type TranslationConfig = {
  entityType: string;
  translatableFields: string[];
};

export type TranslatableFields = Record<string, string>;

export interface TranslationEntityKey {
  entityType: string;
  entityId: string;
}

export interface TranslationBatchKey {
  entityType: string;
  entityIds: string[];
  locale: string;
}

export interface TranslatedField {
  entityType: string;
  locale: string;
  field: string;
  value: string;
}

export interface TranslatedFields {
  defaultLocaleData: TranslatableFields;
  translations: TranslatedField[];
}

export type TranslatableEntity = Record<string, unknown> & { id: string };
