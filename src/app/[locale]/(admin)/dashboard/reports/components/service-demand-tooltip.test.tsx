import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import messages from '@/messages/es.json';

import { ServiceDemandTooltip } from './service-demand-tooltip';

const renderTooltip = (active: boolean) =>
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ServiceDemandTooltip
        active={active}
        payload={[{ payload: { monthName: 'marzo de 2026', appointments: 9 } }]}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
});

describe('ServiceDemandTooltip', () => {
  test('shows the month and its number of appointments', () => {
    renderTooltip(true);

    expect(screen.getByText('marzo de 2026')).toBeInTheDocument();
    expect(screen.getByText('9 citas')).toBeInTheDocument();
  });

  test('renders nothing when no bar is active', () => {
    const { container } = renderTooltip(false);

    expect(container).toBeEmptyDOMElement();
  });
});
