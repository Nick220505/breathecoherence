import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import type { OrderReceipt } from '@/features/checkout/types';
import en from '@/messages/en.json';

import { OrderReceiptDetails } from './order-receipt-details';

const receipt: OrderReceipt = {
  orderId: '1a2b3c4d-0000-0000-0000-000000000000',
  status: 'PAID',
  subtotalCents: 1_999,
  taxCents: 120,
  totalCents: 2_119,
  isConfirmationEmailSent: true,
};

const renderDetails = (
  props: Partial<React.ComponentProps<typeof OrderReceiptDetails>>,
) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <OrderReceiptDetails
        receipt={null}
        failure={null}
        isLoading={false}
        isPaymentProcessing={false}
        isConfirmationEmailPending={false}
        {...props}
      />
    </NextIntlClientProvider>,
  );

const emailTexts = [
  en.OrderReceiptDetails.confirmationSent,
  en.OrderReceiptDetails.confirmationSending,
  en.OrderReceiptDetails.confirmationNotSent,
];
const getShownEmailTexts = () =>
  emailTexts.filter((text) => screen.queryByText(text) !== null);

afterEach(() => {
  cleanup();
});

describe('OrderReceiptDetails', () => {
  test('shows what the customer paid', () => {
    renderDetails({ receipt });

    expect(screen.getByText('#1a2b3c4d')).toBeVisible();
    expect(
      screen.getAllByRole('term').map(({ textContent }) => textContent),
    ).toEqual(['Subtotal', 'Sales tax', 'Total Amount']);
    expect(
      screen.getAllByRole('definition').map(({ textContent }) => textContent),
    ).toEqual(['$19.99', '$1.20', '$21.19']);
    expect(screen.getByText('Paid')).toBeVisible();
  });

  test.each([
    { isSent: true, isPending: false, text: emailTexts[0] },
    { isSent: true, isPending: true, text: emailTexts[0] },
    { isSent: false, isPending: true, text: emailTexts[1] },
    { isSent: false, isPending: false, text: emailTexts[2] },
  ])(
    'says only what is known about the email (sent: $isSent, pending: $isPending)',
    ({ isSent, isPending, text }) => {
      renderDetails({
        receipt: { ...receipt, isConfirmationEmailSent: isSent },
        isConfirmationEmailPending: isPending,
      });

      expect(getShownEmailTexts()).toEqual([text]);
    },
  );

  test('does not talk about an email while the bank confirms the payment', () => {
    renderDetails({
      receipt: {
        ...receipt,
        status: 'PENDING',
        isConfirmationEmailSent: false,
      },
      isPaymentProcessing: true,
    });

    expect(screen.getByText('Pending')).toBeVisible();
    expect(getShownEmailTexts()).toEqual([]);
  });

  test('says that the details are loading', () => {
    renderDetails({ isLoading: true });

    expect(screen.getByText('Loading order details')).toBeVisible();
    expect(
      screen.queryByText('No order details found.'),
    ).not.toBeInTheDocument();
  });

  test.each([
    {
      errorCode: 'InsufficientStockError',
      message: en.OrderReceiptDetails.InsufficientStockError,
    },
    { errorCode: 'SomethingNew', message: 'Error fetching order details' },
    { errorCode: undefined, message: 'Error fetching order details' },
  ])('explains the failure $errorCode', ({ errorCode, message }) => {
    renderDetails({ failure: { errorCode } });

    expect(screen.getByText(message)).toBeVisible();
    expect(
      screen.getByText('Try viewing your orders in the account section.'),
    ).toBeVisible();
  });

  test('says when there is no order to show', () => {
    renderDetails({});

    expect(screen.getByText('No order details found.')).toBeVisible();
  });
});
