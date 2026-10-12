import 'server-only';

import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';

import {
  CUSTOM_BLEND_CART_ID,
  CUSTOM_BLEND_CART_ID_PREFIX,
  CUSTOM_BLEND_PRICE,
} from './constants';
import {
  InsufficientStockError,
  ProductHasOrdersError,
  ProductNotFoundError,
} from './errors';
import { productRepository } from './repository';
import {
  type CreateProduct,
  type ProductSummary,
  type UpdateProduct,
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
    const customBlendItems: CartItemInput[] = [];

    for (const item of items) {
      if (
        item.id === CUSTOM_BLEND_CART_ID ||
        item.id.startsWith(CUSTOM_BLEND_CART_ID_PREFIX)
      ) {
        customBlendItems.push(item);
        continue;
      }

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
        productId: id,
        quantity,
        name: product.name,
        description: product.description,
        imageBase64: null,
        price: product.price,
        customBlendEssenceIds: null,
      });
    }

    for (const item of customBlendItems) {
      const customBlend = item.customBlend;
      if (
        !customBlend ||
        customBlend.essenceIds.length < 2 ||
        customBlend.essenceIds.length > 7 ||
        new Set(customBlend.essenceIds).size !== customBlend.essenceIds.length
      ) {
        throw new ProductNotFoundError();
      }

      const essences = await Promise.all(
        customBlend.essenceIds.map(async (essenceId) => {
          const essence = await this.findByIdWithStock(essenceId);
          if (essence.stock < item.quantity) {
            throw new InsufficientStockError(
              essence.name,
              essence.stock,
              item.quantity,
            );
          }
          return essence;
        }),
      );
      const essenceNames = essences.map((essence) => essence.name);

      validatedItems.push({
        id: item.id,
        productId: null,
        quantity: item.quantity,
        name: `Custom Blend (${essenceNames.join(', ')})`,
        description: `Base: ${customBlend.base}; Essences: ${essenceNames.join(', ')}`,
        imageBase64: '/images/custom-blend.jpg',
        price: CUSTOM_BLEND_PRICE,
        customBlendEssenceIds: customBlend.essenceIds,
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
