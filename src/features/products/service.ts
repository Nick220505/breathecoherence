import 'server-only';

import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';
import type { Locale } from '@/i18n/routing';

import { ProductHasOrdersError, ProductNotFoundError } from './errors';
import { productRepository } from './repository';
import type {
  CreateProduct,
  ProductSummary,
  UpdateProduct,
} from './validators';
import type { Product } from './schema';
import type { ProductStockInfo, ProductWithCategory } from './types';

export const productService = {
  translationConfig: {
    entityType: 'Product',
    translatableFields: ['name', 'description'],
  } satisfies TranslationConfig,

  async getAll(locale: Locale): Promise<ProductWithCategory[]> {
    const products = await productRepository.findMany();

    return Promise.all(
      products.map(async (product) => {
        const translatedProduct = await translationService.getTranslatedEntity(
          product,
          locale,
          this.translationConfig,
        );

        const translatedCategory = product.category
          ? await translationService.getTranslatedEntity(
              product.category,
              locale,
              categoryService.translationConfig,
            )
          : null;

        return {
          ...translatedProduct,
          category: translatedCategory,
        };
      }),
    );
  },

  async getByCategory(
    categoryName: string,
    locale: Locale,
  ): Promise<ProductWithCategory[]> {
    const products = await productRepository.findByCategory(categoryName);

    return Promise.all(
      products.map(async (product) => {
        const translatedProduct = await translationService.getTranslatedEntity(
          product,
          locale,
          this.translationConfig,
        );

        const translatedCategory = product.category
          ? await translationService.getTranslatedEntity(
              product.category,
              locale,
              categoryService.translationConfig,
            )
          : null;

        return {
          ...translatedProduct,
          category: translatedCategory,
        };
      }),
    );
  },

  async getById(id: string, locale: Locale): Promise<ProductWithCategory> {
    const product = await productRepository.findById(id);

    if (!product) {
      throw new ProductNotFoundError();
    }

    const translatedProduct = await translationService.getTranslatedEntity(
      product,
      locale,
      this.translationConfig,
    );

    const translatedCategory = product.category
      ? await translationService.getTranslatedEntity(
          product.category,
          locale,
          categoryService.translationConfig,
        )
      : null;

    return { ...translatedProduct, category: translatedCategory };
  },

  getCount(): Promise<number> {
    return productRepository.count();
  },

  async getSummaries(locale: Locale): Promise<ProductSummary[]> {
    const products = await productRepository.findMany();

    return Promise.all(
      products.map(async (product) => {
        const translatedProduct = await translationService.getTranslatedEntity(
          product,
          locale,
          this.translationConfig,
        );

        return {
          id: translatedProduct.id,
          name: translatedProduct.name,
          price: translatedProduct.price,
          imageBase64: translatedProduct.imageBase64,
          category: product.category
            ? { name: product.category.name }
            : undefined,
        };
      }),
    );
  },

  async findByIdWithStock(id: string): Promise<ProductStockInfo> {
    const product = await productRepository.findByIdWithStock(id);
    if (!product) {
      throw new ProductNotFoundError();
    }
    return product;
  },

  async create(data: CreateProduct, locale: Locale): Promise<Product> {
    const { categoryId, ...restData } = data;

    const defaultLocaleData = await translationService.getDefaultLocaleData(
      restData,
      locale,
      this.translationConfig,
    );

    const newProduct = await productRepository.create({
      name: defaultLocaleData.name,
      description: defaultLocaleData.description,
      price: restData.price,
      stock: restData.stock,
      imageBase64: restData.imageBase64,
      categoryId,
    });

    await translationService.createTranslations(
      newProduct.id,
      restData,
      locale,
      this.translationConfig,
    );

    return translationService.getTranslatedEntity(
      newProduct,
      locale,
      this.translationConfig,
    );
  },

  async update(
    id: string,
    data: Omit<UpdateProduct, 'id'>,
    locale: Locale,
  ): Promise<Product> {
    const defaultLocaleData = await translationService.getDefaultLocaleData(
      data,
      locale,
      this.translationConfig,
    );

    const updatedProduct = await productRepository.update(id, {
      ...data,
      ...defaultLocaleData,
    });

    await translationService.updateTranslations(
      id,
      data,
      locale,
      this.translationConfig,
    );

    return translationService.getTranslatedEntity(
      updatedProduct,
      locale,
      this.translationConfig,
    );
  },

  async delete(id: string, locale: Locale): Promise<Product> {
    const translatedProduct = await this.getById(id, locale);

    const hasOrders = await productRepository.hasOrders(id);

    if (hasOrders) {
      throw new ProductHasOrdersError();
    }

    await translationService.deleteTranslations(id, this.translationConfig);

    await productRepository.delete(id);

    return translatedProduct;
  },
};
