'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  Edit,
  Trash2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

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
import type { ProductWithCategory } from '@/features/products/types';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { DeleteProductDialog } from './delete-product-dialog';
import { EditProductDialog } from './edit-product-dialog';

interface ProductTableProps {
  products: ProductWithCategory[];
  canDeleteProducts: boolean;
}

type StockSortDirection = 'ascending' | 'descending';

export function ProductTable({
  products,
  canDeleteProducts,
}: Readonly<ProductTableProps>) {
  const t = useTranslations('ProductTable');
  const locale = useLocale();
  const [editingProduct, setEditingProduct] =
    useState<ProductWithCategory | null>(null);
  const [deletingProduct, setDeletingProduct] =
    useState<ProductWithCategory | null>(null);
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
            <TableHead>{t('createdAt')}</TableHead>
            <TableHead>{t('updatedAt')}</TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orderedProducts.map((product) => {
            let imageToDisplay: string;
            const actualImageValue = product.imageBase64;
            if (actualImageValue && actualImageValue.trim() !== '') {
              imageToDisplay = actualImageValue;
            } else if (product.category?.name === 'Sacred Geometry') {
              imageToDisplay = `/products/sacred-geometry.svg#${product.id}`;
            } else {
              imageToDisplay = '/products/flower-essence.svg';
            }

            let stockBadgeVariant: React.ComponentProps<
              typeof Badge
            >['variant'] = 'destructive';
            if (product.stock > 10) {
              stockBadgeVariant = 'default';
            } else if (product.stock > 0) {
              stockBadgeVariant = 'secondary';
            }

            const stockDisplay =
              product.stock > 0 ? product.stock : t('outOfStock');

            return (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="relative h-16 w-16">
                    <Image
                      src={imageToDisplay}
                      alt={product.name}
                      fill
                      className="rounded-lg object-cover"
                      sizes="64px"
                      placeholder={
                        imageToDisplay.startsWith('data:image')
                          ? 'blur'
                          : 'empty'
                      }
                      blurDataURL={
                        imageToDisplay.startsWith('data:image')
                          ? imageToDisplay
                          : ''
                      }
                    />
                  </div>
                </TableCell>
                <TableCell className="font-medium">{product.name}</TableCell>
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
                  <Badge variant={stockBadgeVariant}>{stockDisplay}</Badge>
                </TableCell>
                <TableCell>{formatDate(product.createdAt, locale)}</TableCell>
                <TableCell>{formatDate(product.updatedAt, locale)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="icon"
                          onClick={() => setEditingProduct(product)}
                          aria-label={t('editTooltip')}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('editTooltip')}</p>
                      </TooltipContent>
                    </Tooltip>
                    {canDeleteProducts && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="destructive"
                            size="icon"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={t('deleteTooltip')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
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
        <EditProductDialog
          product={editingProduct}
          open={!!editingProduct}
          onOpenChange={(open) => !open && setEditingProduct(null)}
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
