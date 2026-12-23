import 'server-only';

import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';

import {
  CUSTOM_BLEND_CART_ID,
  CUSTOM_BLEND_CART_ID_PREFIX,
  CUSTOM_BLEND_PRICE_CENTS,
} from './constants';
import {
  InsufficientStockError,
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
} from './errors';
import { productRepository } from './repository';
import type { Product } from './schema';
import type {
  CartItemInput,
  LocalizedProduct,
  LowStockProduct,
  ProductStockInfo,
  ProductStockLevel,
  ProductWithCategory,
  ValidatedCartItem,
} from './types';
import type {
  CreateProduct,
  ProductSummary,
  UpdateProduct,
} from './validators';

export const productService = {
  translationConfig: {
    entityType: 'Product',
    translatableFields: ['name', 'description'],
  } satisfies TranslationConfig,

  async translateAllWithCategory(
    products: ProductWithCategory[],
    locale: string,
  ): Promise<LocalizedProduct[]> {
    const categoriesById = new Map<string, Category>();

    for (const product of products) {
      if (product.category) {
        categoriesById.set(product.category.id, product.category);
      }
    }

    const [translatedProducts, translatedCategories] = await Promise.all([
      translationService.getTranslatedEntities(
        products,
        locale,
        this.translationConfig,
      ),
      translationService.getTranslatedEntities(
        [...categoriesById.values()],
        locale,
        categoryService.translationConfig,
      ),
    ]);

    const translatedCategoriesById = new Map(
      translatedCategories.map((category) => [category.id, category] as const),
    );

    const translatedProductsWithCategories = translatedProducts.map(
      (product) => {
        const translatedCategory = product.category
          ? {
              ...product.category,
              ...translatedCategoriesById.get(product.category.id),
              defaultName: product.category.name,
            }
          : null;

        return { ...product, category: translatedCategory };
      },
    );

    return translatedProductsWithCategories;
  },

  async translateWithCategory(
    product: ProductWithCategory,
    locale: string,
  ): Promise<LocalizedProduct> {
    const [translatedProduct] = await this.translateAllWithCategory(
      [product],
      locale,
    );
    return translatedProduct;
  },

  async getAll(locale: string): Promise<LocalizedProduct[]> {
    const products = await productRepository.findMany();

    const translatedProducts = await this.translateAllWithCategory(
      products,
      locale,
    );
    return translatedProducts;
  },

  async getByCategory(
    categoryName: string,
    locale: string,
  ): Promise<LocalizedProduct[]> {
    const products = await productRepository.findByCategory(categoryName);

    const translatedProducts = await this.translateAllWithCategory(
      products,
      locale,
    );
    return translatedProducts;
  },

  async getSummaries(locale: string): Promise<ProductSummary[]> {
    const products = await productRepository.findMany();

    const translatedProducts = await translationService.getTranslatedEntities(
      products,
      locale,
      this.translationConfig,
    );

    const productSummaries = translatedProducts.map((product) => ({
      id: product.id,
      name: product.name,
      priceCents: product.priceCents,
      imageBase64: null,
      category: product.category ? { name: product.category.name } : undefined,
    }));
    return productSummaries;
  },

  async getStockLevels(locale: string): Promise<ProductStockLevel[]> {
    const stockLevels = await productRepository.findStockLevels();

    const translatedStockLevels =
      await translationService.getTranslatedEntities(
        stockLevels,
        locale,
        this.translationConfig,
      );
    return translatedStockLevels;
  },

  async getLowStock(): Promise<LowStockProduct[]> {
    const products = await productRepository.findLowStock();
    return products;
  },

  async getCount(): Promise<number> {
    const productCount = await productRepository.count();
    return productCount;
  },

  async getById(id: string, locale: string): Promise<LocalizedProduct> {
    const product = await productRepository.findById(id);
    if (!product) throw new ProductNotFoundError();

    const translatedProduct = await this.translateWithCategory(product, locale);
    return translatedProduct;
  },

  async getByIdWithStock(id: string): Promise<ProductStockInfo> {
    const product = await productRepository.findByIdWithStock(id);
    if (!product) throw new ProductNotFoundError();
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
      const product = await this.getByIdWithStock(id);

      if (product.stock < quantity)
        throw new InsufficientStockError(product.name, product.stock, quantity);

      validatedItems.push({
        id,
        productId: id,
        quantity,
        name: product.name,
        description: product.description,
        imageBase64: null,
        priceCents: product.priceCents,
        customBlendEssenceIds: null,
      });
    }

    for (const item of customBlendItems) {
      const customBlend = item.customBlend;
      const isValidCustomBlend =
        customBlend &&
        customBlend.essenceIds.length >= 2 &&
        customBlend.essenceIds.length <= 7 &&
        new Set(customBlend.essenceIds).size === customBlend.essenceIds.length;

      if (!isValidCustomBlend) throw new ProductNotFoundError();

      const essences = await Promise.all(
        customBlend.essenceIds.map(async (essenceId) => {
          const essence = await this.getByIdWithStock(essenceId);
          if (essence.stock < item.quantity)
            throw new InsufficientStockError(
              essence.name,
              essence.stock,
              item.quantity,
            );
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
        priceCents: CUSTOM_BLEND_PRICE_CENTS,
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
      priceCents: restData.priceCents,
      stock: restData.stock,
      imageBase64: restData.imageBase64,
      categoryId,
    });
    if (!newProduct) throw new ProductNameAlreadyExistsError();

    await translationService.createTranslations(
      newProduct.id,
      restData,
      locale,
      this.translationConfig,
    );

    const translatedProduct = await translationService.getTranslatedEntity(
      newProduct,
      locale,
      this.translationConfig,
    );
    return translatedProduct;
  },

  async update(
    id: string,
    data: UpdateProduct,
    locale: string,
  ): Promise<Product> {
    const defaultLocaleData = await translationService.getDefaultLocaleData(
      data,
      locale,
      this.translationConfig,
    );

    const existingProduct = await productRepository.findByName(
      defaultLocaleData.name,
    );
    if (existingProduct && existingProduct.id !== id)
      throw new ProductNameAlreadyExistsError();

    const updatedProduct = await productRepository.update(id, {
      ...data,
      ...defaultLocaleData,
    });
    if (!updatedProduct) throw new ProductNotFoundError();

    await translationService.updateTranslations(
      id,
      data,
      locale,
      this.translationConfig,
    );

    const translatedProduct = await translationService.getTranslatedEntity(
      updatedProduct,
      locale,
      this.translationConfig,
    );
    return translatedProduct;
  },

  async delete(id: string, locale: string): Promise<Product> {
    const translatedProduct = await this.getById(id, locale);

    const hasOrders = await productRepository.hasOrders(id);
    if (hasOrders) throw new ProductHasOrdersError();

    await translationService.deleteTranslations(id, this.translationConfig);
    await productRepository.delete(id);

    return translatedProduct;
  },
};
