import { MotionConfig } from 'motion/react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';

import { getSharedMessages } from '@/i18n/client-messages';

import { CartProvider } from './cart-provider';

interface ProvidersProps {
  children: React.ReactNode;
}

export async function Providers({ children }: ProvidersProps) {
  const messages = await getMessages();

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <NextIntlClientProvider messages={getSharedMessages(messages)}>
        <CartProvider>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </CartProvider>
      </NextIntlClientProvider>
    </ThemeProvider>
  );
}
