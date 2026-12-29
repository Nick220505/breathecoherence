import type { RefundableItem } from './types';

export function getRefundCents(
  totalCents: number,
  items: RefundableItem[],
): number {
  let subtotalCents = 0;
  let earlierCents = 0;
  let requestedCents = 0;

  for (const { priceCents, quantity, returnedUnits, requestedUnits } of items) {
    const availableUnits = Math.max(quantity - returnedUnits, 0);
    subtotalCents += priceCents * quantity;
    earlierCents += priceCents * returnedUnits;
    requestedCents += priceCents * Math.min(requestedUnits, availableUnits);
  }
  if (subtotalCents === 0) return 0;

  const getShareOfTotal = (amountCents: number) =>
    Math.round((totalCents * amountCents) / subtotalCents);

  return (
    getShareOfTotal(earlierCents + requestedCents) -
    getShareOfTotal(earlierCents)
  );
}
