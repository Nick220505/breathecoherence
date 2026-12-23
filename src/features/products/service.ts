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
  ProductStockChangedError,
} from './errors';
import { productRepository } from './repository';
import type { Product } from './schema';
import { getStockStatus } from './stock-status';
import type {
  CartItemInput,
  CatalogProduct,
  LocalizedProduct,
  ProductStockInfo,
  ProductStockLevel,
  ProductWithCategory,
  ValidatedCartItem,
} from './types';
import type {
  CreateProduct,
  UpdateProduct,
  UpdateProductStatus,
} from './validators';

export const productService = {
  translationConfig: {
    entityType: 'Product',
    translatableFields: ['name', 'description'],
  } satisfies TranslationConfig,

  async translateAllWithCategory<
    T extends Pick<ProductWithCategory, 'id' | 'category'>,
  >(
    products: T[],
    locale: string,
  ): Promise<(T & Pick<LocalizedProduct, 'category'>)[]> {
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

  async getActive(locale: string): Promise<LocalizedProduct[]> {
    const products = await productRepository.findMany({ isActive: true });

    const translatedProducts = await this.translateAllWithCategory(
      products,
      locale,
    );
    return translatedProducts;
  },

  async getByCategory(
    categorySlug: string,
    locale: string,
  ): Promise<LocalizedProduct[]> {
    const products = await productRepository.findMany({
      categorySlug,
      isActive: true,
    });

    const translatedProducts = await this.translateAllWithCategory(
      products,
      locale,
    );
    return translatedProducts;
  },

  async getCatalog(locale: string): Promise<CatalogProduct[]> {
    const products = await productRepository.findCatalog();

    const translatedProducts = await this.translateAllWithCategory(
      products,
      locale,
    );
    return translatedProducts;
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

  async getLowStock(locale: string): Promise<ProductStockLevel[]> {
    const stockLevels = await this.getStockLevels(locale);
    const lowStockProducts = stockLevels.filter(
      (product) => getStockStatus(product) !== 'IN_STOCK',
    );
    return lowStockProducts;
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

  async getActiveById(id: string, locale: string): Promise<LocalizedProduct> {
    const product = await this.getById(id, locale);
    if (!product.isActive) throw new ProductNotFoundError();
    return product;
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
    const { defaultLocaleData, translations } =
      await translationService.translateFields(
        data,
        locale,
        this.translationConfig,
      );

    const newProduct = await productRepository.create({
      ...data,
      ...defaultLocaleData,
    });
    if (!newProduct) throw new ProductNameAlreadyExistsError();

    await translationService.saveTranslations(newProduct.id, translations);

    const translatedProduct = await translationService.getTranslatedEntity(
      newProduct,
      locale,
      this.translationConfig,
    );
    return translatedProduct;
  },

  async update(
    id: string,
    {
      name,
      description,
      categoryId,
      priceCents,
      minStock,
      imageBase64,
      stockChange,
    }: UpdateProduct,
    locale: string,
  ): Promise<Product> {
    const currentProduct = await this.getById(id, locale);
    const { defaultLocaleData, translations } =
      await translationService.translateFields(
        translationService.getChangedFields(
          currentProduct,
          { name, description },
          this.translationConfig,
        ),
        locale,
        this.translationConfig,
      );

    if (defaultLocaleData.name) {
      const existingProduct = await productRepository.findByName(
        defaultLocaleData.name,
      );
      if (existingProduct && existingProduct.id !== id)
        throw new ProductNameAlreadyExistsError();
    }

    const updatedProduct = await productRepository.update(
      id,
      {
        ...defaultLocaleData,
        categoryId,
        priceCents,
        minStock,
        imageBase64,
        ...(stockChange && { stock: stockChange.to }),
      },
      stockChange?.from,
    );
    if (!updatedProduct) {
      await this.getById(id, locale);
      throw new ProductStockChangedError();
    }

    await translationService.saveTranslations(id, translations);

    const translatedProduct = await translationService.getTranslatedEntity(
      updatedProduct,
      locale,
      this.translationConfig,
    );
    return translatedProduct;
  },

  async updateStatus(
    id: string,
    { isActive }: UpdateProductStatus,
    locale: string,
  ): Promise<Product> {
    const updatedProduct = await productRepository.update(id, { isActive });
    if (!updatedProduct) throw new ProductNotFoundError();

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

    await productRepository.delete(id);
    await translationService.deleteTranslations(id, this.translationConfig);

    return translatedProduct;
  },
};
