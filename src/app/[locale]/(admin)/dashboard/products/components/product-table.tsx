'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  Edit,
  Power,
  PowerOff,
  Trash2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { StockStatusBadge } from '@/components/stock-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { Category } from '@/features/categories/schema';
import { getProductImage } from '@/features/products/product-image';
import type { LocalizedProduct } from '@/features/products/types';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { DeleteProductDialog } from './delete-product-dialog';
import { ProductFormDialog } from './product-form-dialog';
import { ProductStatusDialog } from './product-status-dialog';

interface ProductTableProps {
  products: LocalizedProduct[];
  categories: Category[];
  canChangeStatus: boolean;
  canDelete: boolean;
}

type StockSortDirection = 'ascending' | 'descending';

export function ProductTable({
  products,
  categories,
  canChangeStatus,
  canDelete,
}: Readonly<ProductTableProps>) {
  const t = useTranslations('ProductTable');
  const locale = useLocale();
  const [editingProduct, setEditingProduct] = useState<LocalizedProduct | null>(
    null,
  );
  const [deletingProduct, setDeletingProduct] =
    useState<LocalizedProduct | null>(null);
  const [statusProduct, setStatusProduct] = useState<LocalizedProduct | null>(
    null,
  );
  const [stockSortDirection, setStockSortDirection] =
    useState<StockSortDirection>('ascending');
  const orderedProducts = products.toSorted((first, second) =>
    stockSortDirection === 'ascending'
      ? first.stock - second.stock
      : second.stock - first.stock,
  );

  const toggleStockSort = () => {
    setStockSortDirection((currentDirection) =>
      currentDirection === 'ascending' ? 'descending' : 'ascending',
    );
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('image')}</TableHead>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('category')}</TableHead>
            <TableHead>{t('price')}</TableHead>
            <TableHead>
              <div className="flex items-center gap-1">
                {t('stock')}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={toggleStockSort}
                  aria-label={t('sortStock')}
                  title={t('sortStock')}
                >
                  {stockSortDirection === 'ascending' ? (
                    <ArrowUpNarrowWide />
                  ) : (
                    <ArrowDownNarrowWide />
                  )}
                </Button>
              </div>
            </TableHead>
            <TableHead>{t('minStock')}</TableHead>
            <TableHead className="hidden 2xl:table-cell">
              {t('createdAt')}
            </TableHead>
            <TableHead className="hidden 2xl:table-cell">
              {t('updatedAt')}
            </TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orderedProducts.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={9}
                className="text-muted-foreground py-8 text-center whitespace-normal"
              >
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
          {orderedProducts.map((product) => {
            return (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="relative h-16 w-16">
                    <Image
                      src={getProductImage(product)}
                      alt={product.name}
                      fill
                      className="rounded-lg object-cover"
                      sizes="64px"
                    />
                  </div>
                </TableCell>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    {product.name}
                    {!product.isActive && (
                      <Badge variant="outline">{t('inactive')}</Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    {product.category?.name || 'N/A'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="font-semibold">
                    {formatMoney(product.priceCents, locale)}
                  </Badge>
                </TableCell>
                <TableCell>
                  <StockStatusBadge
                    stock={product.stock}
                    minStock={product.minStock}
                  />
                </TableCell>
                <TableCell>{product.minStock}</TableCell>
                <TableCell className="hidden 2xl:table-cell">
                  {formatDate(product.createdAt, locale)}
                </TableCell>
                <TableCell className="hidden 2xl:table-cell">
                  {formatDate(product.updatedAt, locale)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            size="icon"
                            onClick={() => setEditingProduct(product)}
                            aria-label={t('editTooltip')}
                          />
                        }
                      >
                        <Edit className="h-4 w-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('editTooltip')}</p>
                      </TooltipContent>
                    </Tooltip>
                    {canChangeStatus && (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setStatusProduct(product)}
                              aria-label={
                                product.isActive
                                  ? t('deactivateTooltip')
                                  : t('activateTooltip')
                              }
                            />
                          }
                        >
                          {product.isActive ? (
                            <PowerOff className="h-4 w-4" />
                          ) : (
                            <Power className="h-4 w-4" />
                          )}
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>
                            {product.isActive
                              ? t('deactivateTooltip')
                              : t('activateTooltip')}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                    {canDelete && (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              variant="destructive"
                              size="icon"
                              onClick={() => setDeletingProduct(product)}
                              aria-label={t('deleteTooltip')}
                            />
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t('deleteTooltip')}</p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {editingProduct && (
        <ProductFormDialog
          product={editingProduct}
          categories={categories}
          open={!!editingProduct}
          onOpenChange={(open) => !open && setEditingProduct(null)}
        />
      )}

      {statusProduct && (
        <ProductStatusDialog
          product={statusProduct}
          open={!!statusProduct}
          onOpenChange={(open) => !open && setStatusProduct(null)}
        />
      )}

      {deletingProduct && (
        <DeleteProductDialog
          product={deletingProduct}
          open={!!deletingProduct}
          onOpenChange={(open) => !open && setDeletingProduct(null)}
        />
      )}
    </>
  );
}
