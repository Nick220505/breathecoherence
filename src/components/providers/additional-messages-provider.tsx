'use client';

import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  type Messages,
} from 'next-intl';

interface AdditionalMessagesProviderProps {
  messages: Messages;
  children: React.ReactNode;
}

export function AdditionalMessagesProvider({
  messages,
  children,
}: Readonly<AdditionalMessagesProviderProps>) {
  const locale = useLocale();
  const sharedMessages = useMessages();

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={{ ...sharedMessages, ...messages }}
    >
      {children}
    </NextIntlClientProvider>
  );
}
