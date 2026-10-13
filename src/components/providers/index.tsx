import { NextIntlClientProvider } from 'next-intl';
import { ThemeProvider } from 'next-themes';

import { CartProvider } from './cart-provider';
import { PayPalProvider } from './paypal-provider';

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <NextIntlClientProvider>
        <CartProvider>
          <PayPalProvider>{children}</PayPalProvider>
        </CartProvider>
      </NextIntlClientProvider>
    </ThemeProvider>
  );
}
