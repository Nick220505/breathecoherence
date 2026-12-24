import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { describe, expect, test } from 'vitest';

import { AdditionalMessagesProvider } from './additional-messages-provider';

const Shared = () => {
  const t = useTranslations('Shared');
  return <p>{t('greeting')}</p>;
};

const Extra = () => {
  const t = useTranslations('Extra');
  return <p>{t('greeting')}</p>;
};

describe('AdditionalMessagesProvider', () => {
  test('adds messages to the ones already available', () => {
    render(
      <NextIntlClientProvider
        locale="es"
        messages={{ Shared: { greeting: 'Hola' } }}
      >
        <AdditionalMessagesProvider messages={{ Extra: { greeting: 'panel' } }}>
          <Shared />
          <Extra />
        </AdditionalMessagesProvider>
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Hola')).toBeInTheDocument();
    expect(screen.getByText('panel')).toBeInTheDocument();
  });
});
