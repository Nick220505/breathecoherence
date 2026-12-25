import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';
import { CATALOG_CACHE_TAG, expireCatalogCache } from '@/lib/catalog-cache';

import { SLUGS_BY_DEFAULT_NAME } from './constants';
import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from './errors';
import { categoryRepository } from './repository';
import type { Category } from './schema';
import type { LocalizedCategory } from './types';
import type { CreateCategory, UpdateCategory } from './validators';

const findFreeSlug = async (defaultName: string): Promise<string | null> => {
  const slug = SLUGS_BY_DEFAULT_NAME.get(defaultName);
  if (!slug) return null;

  const slugOwner = await categoryRepository.findBySlug(slug);
  return slugOwner ? null : slug;
};

export const categoryService = {
  translationConfig: {
    entityType: 'Category',
    translatableFields: ['name', 'description'],
  } satisfies TranslationConfig,

  async getAll(locale: string): Promise<LocalizedCategory[]> {
    const categories = await categoryRepository.findMany();

    const translatedCategories = await translationService.getTranslatedEntities(
      categories,
      locale,
      this.translationConfig,
    );

    const localizedCategories = translatedCategories.map((category, index) => ({
      ...category,
      defaultName: categories[index]?.name ?? category.name,
    }));
    return localizedCategories;
  },

  async getAllCached(locale: string): Promise<LocalizedCategory[]> {
    'use cache';
    cacheLife('days');
    cacheTag(CATALOG_CACHE_TAG);

    const localizedCategories = await categoryService.getAll(locale);
    return localizedCategories;
  },

  async getCount(): Promise<number> {
    const categoryCount = await categoryRepository.count();
    return categoryCount;
  },

  async getById(id: string, locale: string): Promise<Category> {
    const category = await categoryRepository.findById(id);
    if (!category) throw new CategoryNotFoundError();

    const translatedCategory = await translationService.getTranslatedEntity(
      category,
      locale,
      this.translationConfig,
    );
    return translatedCategory;
  },

  async create(data: CreateCategory, locale: string): Promise<Category> {
    const { defaultLocaleData, translations } =
      await translationService.translateFields(
        data,
        locale,
        this.translationConfig,
      );
    const slug = await findFreeSlug(defaultLocaleData.name ?? data.name);

    const newCategory = await categoryRepository.create({
      ...data,
      ...defaultLocaleData,
      slug,
    });
    if (!newCategory) throw new CategoryNameAlreadyExistsError();

    await translationService.saveTranslations(newCategory.id, translations);
    expireCatalogCache();

    const translatedCategory = await translationService.getTranslatedEntity(
      newCategory,
      locale,
      this.translationConfig,
    );
    return translatedCategory;
  },

  async update(
    id: string,
    data: UpdateCategory,
    locale: string,
  ): Promise<Category> {
    const currentCategory = await this.getById(id, locale);
    const changedFields = translationService.getChangedFields(
      currentCategory,
      data,
      this.translationConfig,
    );
    if (Object.keys(changedFields).length === 0) return currentCategory;

    const { defaultLocaleData, translations } =
      await translationService.translateFields(
        changedFields,
        locale,
        this.translationConfig,
      );

    if (defaultLocaleData.name) {
      const existingCategory = await categoryRepository.findByName(
        defaultLocaleData.name,
      );
      if (existingCategory && existingCategory.id !== id)
        throw new CategoryNameAlreadyExistsError();
    }

    const slug =
      currentCategory.slug ??
      (defaultLocaleData.name
        ? await findFreeSlug(defaultLocaleData.name)
        : null);
    const updatedCategory = await categoryRepository.update(id, {
      ...defaultLocaleData,
      slug,
    });
    if (!updatedCategory) throw new CategoryNotFoundError();

    await translationService.saveTranslations(id, translations);
    expireCatalogCache();

    const translatedCategory = await translationService.getTranslatedEntity(
      updatedCategory,
      locale,
      this.translationConfig,
    );
    return translatedCategory;
  },

  async delete(id: string, locale: string): Promise<Category> {
    const translatedCategory = await this.getById(id, locale);

    const hasProducts = await categoryRepository.hasProducts(id);
    if (hasProducts) throw new CategoryHasProductsError();

    await categoryRepository.delete(id);
    await translationService.deleteTranslations(id, this.translationConfig);
    expireCatalogCache();

    return translatedCategory;
  },
};
