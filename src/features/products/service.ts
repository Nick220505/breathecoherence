import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';
import { cache } from 'react';

import { activityService } from '@/features/activity/service';
import type { ActivityEntry } from '@/features/activity/types';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { translationService } from '@/features/translations/service';
import type { TranslationConfig } from '@/features/translations/types';
import { CATALOG_CACHE_TAG, expireCatalogCache } from '@/lib/catalog-cache';

import { getProductUnits } from './cart-lines';
import {
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
  PRODUCT_NAME_MAX_LENGTH,
} from './constants';
import {
  InsufficientStockError,
  ProductBaseRequiredError,
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
  ProductStockChangedError,
} from './errors';
import { deleteProductImage, uploadProductImage } from './image-storage';
import { productRepository } from './repository';
import type { Product } from './schema';
import { getStockStatus } from './stock-status';
import type {
  CartItemInput,
  CatalogProduct,
  LiveProduct,
  LocalizedProduct,
  LocalizedProductName,
  ProductStockInfo,
  ProductStockLevel,
  ProductWithCategory,
  PublicProduct,
  ValidatedCartItem,
} from './types';
import type {
  CreateProduct,
  UpdateProduct,
  UpdateProductStatus,
} from './validators';

interface ProductActivityInput {
  staffId: string;
  previousPriceCents: number;
  product: Product;
  stockChange: UpdateProduct['stockChange'];
}

/** Leaves out what only the staff needs, such as the minimum stock. */
const toPublicProduct = ({
  id,
  name,
  description,
  priceCents,
  stock,
  isActive,
  imageUrl,
  createdAt,
  updatedAt,
  categoryId,
  category,
}: LocalizedProduct): PublicProduct => ({
  id,
  name,
  description,
  priceCents,
  stock,
  isActive,
  imageUrl,
  createdAt,
  updatedAt,
  categoryId,
  category,
});

const getProductActivity = ({
  staffId,
  previousPriceCents,
  product,
  stockChange,
}: ProductActivityInput): ActivityEntry[] => {
  const entry = { staffId, entityId: product.id, entityName: product.name };
  const activity: ActivityEntry[] = [];
  if (product.priceCents !== previousPriceCents) {
    activity.push({
      ...entry,
      action: 'PRODUCT_PRICE_CHANGED',
      previousValue: previousPriceCents,
      newValue: product.priceCents,
    });
  }
  if (stockChange && stockChange.from !== stockChange.to) {
    activity.push({
      ...entry,
      action: 'PRODUCT_STOCK_CHANGED',
      previousValue: stockChange.from,
      newValue: stockChange.to,
    });
  }
  return activity;
};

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
    const products = await getRequestCatalog(locale);
    return products;
  },

  async getActiveCached(locale: string): Promise<LocalizedProduct[]> {
    const products = await getCachedCatalog(locale);
    return products;
  },

  async getByCategory(
    categorySlug: string,
    locale: string,
  ): Promise<LocalizedProduct[]> {
    const products = await this.getActive(locale);
    const categoryProducts = products.filter(
      ({ category }) => category?.slug === categorySlug,
    );
    return categoryProducts;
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

  async getNames(
    ids: string[],
    locale: string,
  ): Promise<LocalizedProductName[]> {
    if (ids.length === 0) return [];

    const products = await productRepository.findNames(ids);
    const productNames = products.map((product) => ({
      ...product,
      defaultName: product.name,
    }));

    const translatedNames = await translationService.getTranslatedEntities(
      productNames,
      locale,
      this.translationConfig,
    );
    return translatedNames;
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

  async getActiveById(id: string, locale: string): Promise<PublicProduct> {
    const product = await this.getById(id, locale);
    if (!product.isActive) throw new ProductNotFoundError();
    return toPublicProduct(product);
  },

  async getByIdWithStock(id: string): Promise<ProductStockInfo> {
    const product = await productRepository.findByIdWithStock(id);
    if (!product) throw new ProductNotFoundError();
    return product;
  },

  async validateCartItems(
    items: CartItemInput[],
  ): Promise<ValidatedCartItem[]> {
    const units = getProductUnits(items);
    const products = new Map<string, ProductStockInfo>();
    for (const [id, quantity] of units) {
      const product = await this.getByIdWithStock(id);
      if (product.stock < quantity)
        throw new InsufficientStockError(product.name, product.stock, quantity);
      products.set(id, product);
    }

    const validatedItems = items.map((item): ValidatedCartItem => {
      if (item.customBlend) return buildCustomBlendItem(item, products);

      const product = products.get(item.id);
      if (!product) throw new ProductNotFoundError();

      const isFlowerEssence = product.categorySlug === FLOWER_ESSENCE_SLUG;
      if (isFlowerEssence && !item.base) throw new ProductBaseRequiredError();

      return {
        id: item.id,
        productId: item.id,
        quantity: item.quantity,
        name: product.name,
        description: product.description,
        imageBase64: null,
        priceCents: product.priceCents,
        customBlendEssenceIds: null,
        base: isFlowerEssence ? (item.base ?? null) : null,
      };
    });
    return validatedItems;
  },

  async create(
    { image, ...productData }: CreateProduct,
    locale: string,
    staffId: string,
  ): Promise<Product> {
    const { defaultLocaleData, translations } =
      await translationService.translateFields(
        productData,
        locale,
        this.translationConfig,
      );

    const newProduct = await saveWithImage(image, async (imageUrl) => {
      const createdProduct = await productRepository.create({
        ...productData,
        ...defaultLocaleData,
        imageUrl,
      });
      if (!createdProduct) throw new ProductNameAlreadyExistsError();
      return createdProduct;
    });

    await translationService.saveTranslations(newProduct.id, translations);
    expireCatalogCache();
    await activityService.record({
      action: 'PRODUCT_CREATED',
      staffId,
      entityId: newProduct.id,
      entityName: newProduct.name,
      newValue: newProduct.priceCents,
    });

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
      image,
      stockChange,
    }: UpdateProduct,
    locale: string,
    staffId: string,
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

    const updatedProduct = await saveWithImage(image, async (imageUrl) => {
      const savedProduct = await productRepository.update(
        id,
        {
          ...defaultLocaleData,
          categoryId,
          priceCents,
          minStock,
          imageUrl,
          ...(stockChange && { stock: stockChange.to }),
        },
        stockChange?.from,
      );
      if (!savedProduct) {
        await this.getById(id, locale);
        throw new ProductStockChangedError();
      }
      return savedProduct;
    });

    if (image !== undefined) await deleteProductImage(currentProduct.imageUrl);
    await translationService.saveTranslations(id, translations);
    expireCatalogCache();
    await activityService.record(
      ...getProductActivity({
        staffId,
        previousPriceCents: currentProduct.priceCents,
        product: updatedProduct,
        stockChange,
      }),
    );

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
    expireCatalogCache();

    const translatedProduct = await translationService.getTranslatedEntity(
      updatedProduct,
      locale,
      this.translationConfig,
    );
    return translatedProduct;
  },

  async delete(id: string, locale: string, staffId: string): Promise<Product> {
    const translatedProduct = await this.getById(id, locale);

    const hasOrders = await productRepository.hasOrders(id);
    if (hasOrders) throw new ProductHasOrdersError();

    await productRepository.delete(id);
    await deleteProductImage(translatedProduct.imageUrl);
    await translationService.deleteTranslations(id, this.translationConfig);
    expireCatalogCache();
    await activityService.record({
      action: 'PRODUCT_DELETED',
      staffId,
      entityId: id,
      entityName: translatedProduct.name,
    });

    return translatedProduct;
  },
};

const readCatalog = async (locale: string): Promise<LocalizedProduct[]> => {
  const products = await productRepository.findMany({ isActive: true });

  const translatedProducts = await productService.translateAllWithCategory(
    products,
    locale,
  );
  return translatedProducts;
};

const getCachedCatalog = async (
  locale: string,
): Promise<LocalizedProduct[]> => {
  'use cache';
  cacheLife('days');
  cacheTag(CATALOG_CACHE_TAG);

  const products = await readCatalog(locale);
  return products;
};

/**
 * Next.js can save a page with the earlier catalog when a product changes
 * while the page is being built, and then keep it for a day.
 */
const isCatalogOutdated = (
  savedProducts: LocalizedProduct[],
  liveProducts: LiveProduct[],
): boolean => {
  const savedPrices = new Map(
    savedProducts.map(({ id, priceCents }) => [id, priceCents]),
  );
  return liveProducts.some(
    ({ id, priceCents }) => savedPrices.get(id) !== priceCents,
  );
};

const getRequestCatalog = cache(
  async (locale: string): Promise<LocalizedProduct[]> => {
    const [savedProducts, liveProducts] = await Promise.all([
      getCachedCatalog(locale),
      productRepository.findLive(),
    ]);
    const products = isCatalogOutdated(savedProducts, liveProducts)
      ? await readCatalog(locale)
      : savedProducts;
    const stockById = new Map(liveProducts.map(({ id, stock }) => [id, stock]));

    const activeProducts = products.flatMap((product) => {
      const stock = stockById.get(product.id);
      return stock === undefined ? [] : [{ ...product, stock }];
    });
    return activeProducts;
  },
);

const saveWithImage = async (
  image: string | null | undefined,
  saveProduct: (imageUrl: string | null | undefined) => Promise<Product>,
): Promise<Product> => {
  if (!image) return saveProduct(image);

  const imageUrl = await uploadProductImage(image);
  try {
    const savedProduct = await saveProduct(imageUrl);
    return savedProduct;
  } catch (error) {
    await deleteProductImage(imageUrl);
    throw error;
  }
};

const buildCustomBlendItem = (
  { id, quantity, customBlend }: CartItemInput,
  products: Map<string, ProductStockInfo>,
): ValidatedCartItem => {
  const isValidCustomBlend =
    customBlend &&
    customBlend.essenceIds.length >= 2 &&
    customBlend.essenceIds.length <= 7 &&
    new Set(customBlend.essenceIds).size === customBlend.essenceIds.length;
  if (!isValidCustomBlend) throw new ProductNotFoundError();

  const essenceNames = customBlend.essenceIds.map((essenceId) => {
    const essence = products.get(essenceId);
    if (essence?.categorySlug !== FLOWER_ESSENCE_SLUG)
      throw new ProductNotFoundError();
    return essence.name;
  });
  const name = `Custom Blend (${essenceNames.join(', ')})`;

  return {
    id,
    productId: null,
    quantity,
    name:
      name.length > PRODUCT_NAME_MAX_LENGTH
        ? `${name.slice(0, PRODUCT_NAME_MAX_LENGTH - 3)}...`
        : name,
    description: `Base: ${customBlend.base}; Essences: ${essenceNames.join(', ')}`,
    imageBase64: CUSTOM_BLEND_IMAGE_PATH,
    priceCents: CUSTOM_BLEND_PRICE_CENTS,
    customBlendEssenceIds: customBlend.essenceIds,
    base: customBlend.base,
  };
};
