import { Heading, Section, Text } from 'react-email';

import type { PaymentMethod } from '@/features/orders/schema';
import type { EmailOrderItem, ShippingAddress } from '@/features/orders/types';
import { formatMoney } from '@/lib/money';

import { EmailLayout } from './email-layout';

interface OrderConfirmationEmailProps {
  orderId: string;
  customerName: string;
  items: EmailOrderItem[];
  totalCents: number;
  paymentMethod?: PaymentMethod | null;
  shippingAddress?: ShippingAddress;
}

export function OrderConfirmationEmail({
  orderId,
  customerName,
  items,
  totalCents,
  paymentMethod,
  shippingAddress,
}: Readonly<OrderConfirmationEmailProps>) {
  const isPaidOnCollection = paymentMethod === 'PHYSICAL';

  return (
    <EmailLayout preview={`Your order #${orderId} is confirmed`}>
      <Heading className="text-center text-gray-800">
        Order Confirmation
      </Heading>
      <Text className="text-base text-gray-600">Dear {customerName},</Text>
      <Text className="text-base text-gray-600">
        {isPaidOnCollection
          ? 'Thank you for your order! Your items are reserved. Please pay for them when you collect them at our physical location.'
          : "Thank you for your order! We're pleased to confirm that your order has been received and is being processed."}
      </Text>

      <Section className="my-6 rounded-lg bg-gray-100 p-6">
        <Heading as="h2" className="mt-0 text-lg text-gray-800">
          Order #{orderId}
        </Heading>

        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-left">
                Product
              </th>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-center">
                Qty
              </th>
              <th className="border-0 border-b border-solid border-gray-300 py-2 text-right">
                Price
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.name}-${index}`}>
                <td className="border-0 border-b border-solid border-gray-300 py-2">
                  {item.name}
                </td>
                <td className="border-0 border-b border-solid border-gray-300 py-2 text-center">
                  {item.quantity}
                </td>
                <td className="border-0 border-b border-solid border-gray-300 py-2 text-right">
                  {formatMoney(item.priceCents * item.quantity, 'en')}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="py-2 text-right font-bold">
                Total:
              </td>
              <td className="py-2 text-right font-bold">
                {formatMoney(totalCents, 'en')}
              </td>
            </tr>
          </tfoot>
        </table>

        {shippingAddress && (
          <div className="mt-6">
            <Heading as="h3" className="mb-2 text-base text-gray-800">
              {isPaidOnCollection ? 'Contact Address:' : 'Shipping Address:'}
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

      <Text className="text-base text-gray-600">
        You can view your order status and history by visiting your account
        page.
      </Text>
      <Text className="text-base text-gray-600">
        Thank you for shopping with us!
      </Text>
    </EmailLayout>
  );
}
