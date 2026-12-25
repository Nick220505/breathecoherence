import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Heading, Section, Text } from 'react-email';

import {
  calculateCheckoutTotals,
  calculateSubtotal,
} from '@/features/checkout/pricing';
import type { Order, PaymentMethod } from '@/features/orders/schema';
import type { EmailOrderItem, ShippingAddress } from '@/features/orders/types';
import { formatCalendarDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { EmailLayout } from './email-layout';

interface OrderConfirmationEmailProps {
  orderId: string;
  customerName?: string;
  items: EmailOrderItem[];
  totalCents: number;
  paymentMethod?: PaymentMethod | null;
  reservedUntil?: Order['reservedUntil'];
  shippingAddress?: ShippingAddress;
  locale: Locale;
}

export async function getOrderConfirmationEmailSubject(
  orderId: string,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({
    locale,
    namespace: 'OrderConfirmationEmail',
  });

  return t('subject', { orderId });
}

export async function OrderConfirmationEmail({
  orderId,
  customerName,
  items,
  totalCents,
  paymentMethod,
  reservedUntil,
  shippingAddress,
  locale,
}: Readonly<OrderConfirmationEmailProps>) {
  const t = await getTranslations({
    locale,
    namespace: 'OrderConfirmationEmail',
  });
  const isPaidOnCollection = paymentMethod === 'PHYSICAL';
  const { subtotalCents, taxCents } = calculateCheckoutTotals(
    calculateSubtotal(items),
  );

  return (
    <EmailLayout locale={locale} preview={t('preview', { orderId })}>
      <Heading className="text-center text-gray-800">{t('title')}</Heading>
      <Text className="text-base text-gray-600">
        {customerName
          ? t('greeting', { customerName })
          : t('greetingWithoutName')}
      </Text>
      <Text className="text-base text-gray-600">
        {isPaidOnCollection ? t('reservedMessage') : t('processingMessage')}
      </Text>
      {reservedUntil && (
        <Text className="text-base text-gray-600">
          {t('reservedUntil', {
            date: formatCalendarDate(reservedUntil, locale),
          })}
        </Text>
      )}

      <Section className="my-6 rounded-lg bg-gray-100 p-6">
        <Heading as="h2" className="mt-0 text-lg text-gray-800">
          {t('orderNumber', { orderId })}
        </Heading>

        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-left">
                {t('product')}
              </th>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-center">
                {t('quantity')}
              </th>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-right">
                {t('price')}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.productName}-${index}`}>
                <td className="border-0 border-b border-solid border-gray-300 py-2">
                  {item.essenceNames
                    ? t('customBlend', {
                        essences: item.essenceNames.join(', '),
                      })
                    : item.productName}
                  {item.base && (
                    <>
                      <br />
                      <span className="text-sm text-gray-600">
                        {t('base', { base: t(`baseName.${item.base}`) })}
                      </span>
                    </>
                  )}
                </td>
                <td className="border-0 border-b border-solid border-gray-300 py-2 text-center">
                  {item.quantity}
                </td>
                <td className="border-0 border-b border-solid border-gray-300 py-2 text-right">
                  {formatMoney(item.priceCents * item.quantity, locale)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="pt-2 text-right">
                {t('subtotal')}
              </td>
              <td className="pt-2 text-right">
                {formatMoney(subtotalCents, locale)}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="pt-1 text-right">
                {t('tax')}
              </td>
              <td className="pt-1 text-right">
                {formatMoney(taxCents, locale)}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="py-2 text-right font-bold">
                {t('total')}
              </td>
              <td className="py-2 text-right font-bold">
                {formatMoney(totalCents, locale)}
              </td>
            </tr>
          </tfoot>
        </table>

        {shippingAddress && (
          <div className="mt-6">
            <Heading as="h3" className="mb-2 text-base text-gray-800">
              {isPaidOnCollection ? t('contactAddress') : t('shippingAddress')}
            </Heading>
            <Text className="m-0 text-base text-gray-600">
              {shippingAddress.address}
              <br />
              {shippingAddress.city}, {shippingAddress.state}{' '}
              {shippingAddress.zipCode}
            </Text>
          </div>
        )}
      </Section>

      <Text className="text-base text-gray-600">{t('viewOrders')}</Text>
      <Text className="text-base text-gray-600">{t('thanks')}</Text>
    </EmailLayout>
  );
}
