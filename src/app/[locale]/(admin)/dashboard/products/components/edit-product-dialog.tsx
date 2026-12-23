'use client';

import Image from 'next/image';
import { useEffect, useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Box,
  DollarSign,
  Image as ImageIcon,
  Info,
  Loader2,
  Package2,
  Tags,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/features/categories/schema';
import type { Product } from '@/features/products/schema';
import type { ProductWithCategory } from '@/features/products/types';
import {
  productFormSchema,
  type ProductForm,
  type ProductFormInput,
} from '@/features/products/validators';
import { useRouter } from '@/i18n/navigation';
import { fromCents, toCents } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

interface EditProductDialogProps extends React.ComponentProps<typeof Dialog> {
  product: ProductWithCategory;
}

export function EditProductDialog({
  product,
  onOpenChange,
  ...props
}: Readonly<EditProductDialogProps>) {
  const t = useTranslations('EditProductDialog');
  const locale = useLocale();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ProductFormInput, unknown, ProductForm>({
    resolver: zodResolver(productFormSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameMin');
        }
        if (path === 'description' && issue.code === 'too_small') {
          return t('validation.descriptionMin');
        }
        if (path === 'categoryId' && issue.code === 'too_small') {
          return t('validation.categoryRequired');
        }
        if (path === 'price' && issue.code === 'too_small') {
          return t('validation.priceMin');
        }
        if (path === 'stock' && issue.code === 'too_small') {
          return t('validation.stockMin');
        }
      },
    }),
    defaultValues: {
      name: product.name,
      description: product.description ?? '',
      categoryId: product.categoryId,
      price: fromCents(product.priceCents),
      stock: product.stock,
      imageBase64: product.imageBase64 ?? '',
    },
  });

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await fetch(`/api/categories?locale=${locale}`);
        if (!response.ok) {
          toast.error(t('error'));
          return;
        }
        const loadedCategories: Category[] = await response.json();
        setCategories(loadedCategories);
      } catch (error) {
        console.error('Error loading categories:', error);
        toast.error(t('error'));
      }
    };

    void loadCategories();
  }, [t, locale]);

  const handleSubmit = async (values: ProductForm) => {
    form.clearErrors('root');
    const { price, ...productData } = values;
    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/products/${product.id}?locale=${locale}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...productData,
              priceCents: toCents(price),
            }),
          },
        );
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t('error');
          form.setError('root', { message: errorMessage });
          return;
        }
        const updatedProduct: Product = await response.json();
        toast.success(t('updatedTitle'), {
          description: t('updatedDescription', { name: updatedProduct.name }),
        });
        onOpenChange?.(false);
        router.refresh();
      } catch (error) {
        console.error('Error updating product:', error);
        form.setError('root', { message: t('error') });
      }
    });
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('imageTooLarge'));
      return;
    }

    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const imageDataUrl = e.target?.result;
      if (typeof imageDataUrl === 'string') {
        form.setValue('imageBase64', imageDataUrl);
      }
      setUploadingImage(false);
    };
    reader.onerror = () => {
      toast.error(t('imageUploadError'));
      setUploadingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const imageValue = useWatch({
    control: form.control,
    name: 'imageBase64',
  });

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent className="sm:max-w-[48rem]">
        <DialogHeader>
          <DialogTitle>{t('editProduct')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('editFormDescription')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Tags className="h-4 w-4" />
                      {t('name')}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder={t('placeholder.name')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      {t('description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t('placeholder.description')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <FormField
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Box className="h-4 w-4" />
                          {t('category')}
                        </FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t('placeholder.category')}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              <SelectLabel>{t('categoriesLabel')}</SelectLabel>
                              {categories.map((category) => (
                                <SelectItem
                                  key={category.id}
                                  value={category.id}
                                >
                                  {category.name}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-1">
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4" />
                          {t('price')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder={t('placeholder.price')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-1">
                  <FormField
                    control={form.control}
                    name="stock"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Package2 className="h-4 w-4" />
                          {t('stock')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            placeholder={t('placeholder.stock')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <FormField
                control={form.control}
                name="imageBase64"
                render={() => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" />
                      {t('image')}
                    </FormLabel>
                    <FormControl>
                      <div className="flex items-center gap-4">
                        <div className="relative h-24 w-24 overflow-hidden rounded-lg border-2 border-dashed">
                          {uploadingImage && (
                            <div className="bg-background/50 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-xs">
                              <Loader2 className="text-primary h-6 w-6 animate-spin" />
                            </div>
                          )}
                          {imageValue ? (
                            <Image
                              src={imageValue}
                              alt={t('preview')}
                              fill
                              className="object-cover"
                              sizes="96px"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <ImageIcon className="text-muted-foreground/50 h-8 w-8" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1">
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            disabled={uploadingImage}
                            className="hidden"
                            id="image-upload-edit"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            disabled={uploadingImage}
                            onClick={() =>
                              document
                                .getElementById('image-upload-edit')
                                ?.click()
                            }
                          >
                            {uploadingImage ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                {t('uploadingImage')}
                              </>
                            ) : (
                              t('chooseFile')
                            )}
                          </Button>
                        </div>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {form.formState.errors.root && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {form.formState.errors.root.message}
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter className="mt-6">
              <DialogClose asChild>
                <Button variant="outline" type="button">
                  {t('cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending || uploadingImage}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('editing')}
                  </>
                ) : (
                  <>{t('edit')}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
