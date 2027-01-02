import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import { RESERVATION_DAYS } from '@/features/orders/constants';
import en from '@/messages/en.json';

import { SuccessHeading, type CheckoutResult } from './success-heading';

const texts = en.SuccessHeading;
const results: [CheckoutResult, string, string][] = [
  ['completed', texts.title, texts.subtitle],
  [
    'physical',
    texts.physicalTitle,
    `Your order is reserved for ${RESERVATION_DAYS} days. Pay when you collect it at our physical location.`,
  ],
  ['confirming', texts.confirmingTitle, texts.confirmingSubtitle],
  ['processing', texts.processingTitle, texts.processingSubtitle],
  ['incomplete', texts.incompleteTitle, texts.incompleteSubtitle],
  ['unverified', texts.unverifiedTitle, texts.unverifiedSubtitle],
];

afterEach(() => {
  cleanup();
});

describe('SuccessHeading', () => {
  test.each(results)(
    'tells the customer what happened when the payment is %s',
    (result, title, subtitle) => {
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <SuccessHeading result={result} />
        </NextIntlClientProvider>,
      );

      expect(
        screen.getByRole('heading', { level: 1, name: title }),
      ).toBeVisible();
      expect(screen.getByText(subtitle)).toBeVisible();
    },
  );
});
