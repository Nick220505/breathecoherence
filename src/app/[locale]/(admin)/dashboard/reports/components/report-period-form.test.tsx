import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { ReportFilter } from '@/features/dashboard/validators';
import messages from '@/messages/es.json';

import { ReportPeriodForm } from './report-period-form';

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const renderForm = (period: ReportFilter['period']) => {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ReportPeriodForm
        period={period}
        dateRange={{ startDate: '2026-03-01', endDate: '2026-03-31' }}
      />
    </NextIntlClientProvider>,
  );
  return userEvent.setup({ pointerEventsCheck: 0 });
};

const submitDates = async (from: string, to: string) => {
  const user = renderForm('custom');
  await user.clear(screen.getByLabelText('Desde'));
  if (from) await user.type(screen.getByLabelText('Desde'), from);
  await user.clear(screen.getByLabelText('Hasta'));
  await user.type(screen.getByLabelText('Hasta'), to);
  await user.click(screen.getByRole('button', { name: 'Ver reporte' }));
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ReportPeriodForm', () => {
  test('puts the chosen period in the address', async () => {
    const user = renderForm('last-12-months');
    expect(screen.queryByLabelText('Desde')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('combobox', { name: 'Período del reporte' }),
    );
    await user.click(
      await screen.findByRole('option', { name: 'Trimestre pasado' }),
    );
    await user.click(screen.getByRole('button', { name: 'Ver reporte' }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        {
          pathname: '/dashboard/reports',
          query: { period: 'last-quarter' },
        },
        { scroll: false },
      ),
    );
  });

  test('puts the chosen dates in the address', async () => {
    await submitDates('2025-01-01', '2025-03-31');

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        {
          pathname: '/dashboard/reports',
          query: { period: 'custom', from: '2025-01-01', to: '2025-03-31' },
        },
        { scroll: false },
      ),
    );
  });

  test.each([
    ['', '2026-03-31', 'Elige una fecha'],
    ['2019-12-31', '2026-03-31', 'Elige una fecha a partir del 1 ene 2020'],
    [
      '2026-03-31',
      '2026-03-01',
      'Elige una fecha entre la fecha inicial y hoy',
    ],
    [
      '2026-03-01',
      '2999-01-01',
      'Elige una fecha entre la fecha inicial y hoy',
    ],
  ])('explains why %s to %s is not valid', async (from, to, message) => {
    await submitDates(from, to);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('removes the message when the first date is corrected', async () => {
    const message = 'Elige una fecha entre la fecha inicial y hoy';
    await submitDates('2026-03-31', '2026-03-01');
    await screen.findByText(message);

    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('Desde'));
    await user.type(screen.getByLabelText('Desde'), '2026-02-01');

    await waitFor(() =>
      expect(screen.queryByText(message)).not.toBeInTheDocument(),
    );
  });
});
