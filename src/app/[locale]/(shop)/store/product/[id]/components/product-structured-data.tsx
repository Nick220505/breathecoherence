import type { Locale } from 'next-intl';

import type { LocalizedProduct } from '@/features/products/types';
import { centsToDecimalString, CURRENCY } from '@/lib/money';
import { getPageUrl } from '@/lib/site-metadata';

interface ProductStructuredDataProps {
  product: LocalizedProduct;
  locale: Locale;
}

export function ProductStructuredData({
  product,
  locale,
}: Readonly<ProductStructuredDataProps>) {
  const { id, name, description, imageUrl, priceCents, stock } = product;
  const url = getPageUrl(locale, () => ({
    pathname: '/store/product/[id]',
    params: { id },
  }));

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    sku: id,
    image: imageUrl ?? undefined,
    offers: {
      '@type': 'Offer',
      url,
      price: centsToDecimalString(priceCents),
      priceCurrency: CURRENCY,
      availability:
        stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replaceAll('<', '\\u003c'),
      }}
    />
  );
}
