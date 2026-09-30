import 'server-only';

import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';

import {
  InsufficientStockError,
  ProductHasOrdersError,
  ProductNotFoundError,
} from './errors';
import { productRepository } from './repository';
import type {
  CreateProduct,
  ProductSummary,
  UpdateProduct,
} from './validators';
import type { Product } from './schema';
import type {
  CartItemInput,
  ProductStockInfo,
  ProductWithCategory,
  ValidatedCartItem,
} from './types';

export const productService = {
  translationConfig: {
    entityType: 'Product',
    translatableFields: ['name', 'description'],
  } satisfies TranslationConfig,

  async getAll(locale: string): Promise<ProductWithCategory[]> {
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
    locale: string,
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

  async getById(id: string, locale: string): Promise<ProductWithCategory> {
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

  async getSummaries(locale: string): Promise<ProductSummary[]> {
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
          imageBase64: null,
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

  async validateCartItems(
    items: CartItemInput[],
  ): Promise<ValidatedCartItem[]> {
    const quantities = new Map<string, number>();

    for (const item of items) {
      quantities.set(item.id, (quantities.get(item.id) ?? 0) + item.quantity);
    }

    const validatedItems: ValidatedCartItem[] = [];
    for (const [id, quantity] of quantities) {
      const product = await this.findByIdWithStock(id);

      if (product.stock < quantity) {
        throw new InsufficientStockError(product.name, product.stock, quantity);
      }

      validatedItems.push({
        id,
        quantity,
        name: product.name,
        price: product.price,
      });
    }

    return validatedItems;
  },

  async create(data: CreateProduct, locale: string): Promise<Product> {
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
    locale: string,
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

  async delete(id: string, locale: string): Promise<Product> {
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
