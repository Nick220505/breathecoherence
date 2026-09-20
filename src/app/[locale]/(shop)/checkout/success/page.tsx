import { Suspense } from 'react';

import CheckoutSuccessClient from './components/checkout-success-client';

export default async function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CheckoutSuccessClient />
    </Suspense>
  );
}
