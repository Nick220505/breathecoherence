export type TranslationConfig = {
  entityType: string;
  translatableFields: string[];
};

export type TranslatableFields = Record<string, string>;

export interface TranslationLocaleKey {
  entityType: string;
  entityId: string;
  locale: string;
}

export interface TranslationBatchKey {
  entityType: string;
  entityIds: string[];
  locale: string;
}

export interface TranslationFieldKey extends TranslationLocaleKey {
  field: string;
}

export type TranslatableEntity = Record<string, unknown> & { id: string };
