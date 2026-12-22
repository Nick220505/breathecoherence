import { MotionConfig } from 'motion/react';
import { NextIntlClientProvider } from 'next-intl';
import { ThemeProvider } from 'next-themes';

import { CartProvider } from './cart-provider';

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <NextIntlClientProvider>
        <CartProvider>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </CartProvider>
      </NextIntlClientProvider>
    </ThemeProvider>
  );
}
