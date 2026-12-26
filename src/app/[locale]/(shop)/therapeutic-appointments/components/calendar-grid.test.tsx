import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, type Locale } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import { WORKING_HOURS } from '@/features/appointments/constants';

import { CalendarGrid } from './calendar-grid';

afterEach(() => {
  cleanup();
});

const renderGrid = (
  dates: string[],
  isLoading = false,
  locale: Locale = 'en',
) =>
  render(
    <NextIntlClientProvider locale={locale} messages={{}}>
      <CalendarGrid
        dates={dates}
        isLoading={isLoading}
        renderSlot={(date, hour) => <p>{`${date} at ${hour}`}</p>}
      />
    </NextIntlClientProvider>,
  );

describe('CalendarGrid', () => {
  test('gives every day a cell for every working hour', () => {
    const dates = ['2027-01-04', '2027-01-05'];
    renderGrid(dates);

    expect(
      screen.getAllByText(/ at \d+$/).map(({ textContent }) => textContent),
    ).toEqual(
      WORKING_HOURS.flatMap((hour) =>
        dates.map((date) => `${date} at ${hour}`),
      ),
    );
    expect(screen.getByText('07:00')).toBeVisible();
    expect(screen.getByText('16:00')).toBeVisible();
  });

  test.each([
    { locale: 'en' as const, weekday: 'Monday', date: 'January 4, 2027' },
    { locale: 'es' as const, weekday: 'lunes', date: '4 de enero de 2027' },
  ])('names the day in $locale', ({ locale, weekday, date }) => {
    renderGrid(['2027-01-04'], false, locale);

    expect(screen.getByText(weekday)).toBeVisible();
    expect(screen.getByText(date)).toBeVisible();
  });

  test.each([true, false])(
    'announces whether the hours are being updated: %s',
    (isLoading) => {
      const { container } = renderGrid(['2027-01-04'], isLoading);

      expect(container.firstElementChild).toHaveAttribute(
        'aria-busy',
        String(isLoading),
      );
    },
  );
});
