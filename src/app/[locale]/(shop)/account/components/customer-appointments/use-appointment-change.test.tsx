import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { CustomerAppointmentChange } from '@/features/appointments/validators';

import { useAppointmentChange } from './use-appointment-change';

const { mockRouter } = vi.hoisted(() => ({ mockRouter: { refresh: vi.fn() } }));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => mockRouter }));

const mockFetch = vi.fn<typeof fetch>();
const onSaved = vi.fn();
const onNoticesRefresh = vi.fn();
const showOutcome = vi.fn();

const newHour: CustomerAppointmentChange = {
  action: 'reschedule',
  appointmentDate: '2027-01-05',
  hour: 10,
};

const renderChange = () =>
  renderHook(() => useAppointmentChange('appointment-1', onSaved), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="es">{children}</NextIntlClientProvider>
    ),
  });

const change = async (requestedChange: CustomerAppointmentChange = newHour) => {
  const { result } = renderChange();
  await act(async () =>
    result.current.changeAppointment(requestedChange, showOutcome),
  );
  return result;
};

const expectNothingSaved = () => {
  expect(onSaved).not.toHaveBeenCalled();
  expect(mockRouter.refresh).not.toHaveBeenCalled();
  expect(onNoticesRefresh).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  window.addEventListener('notifications:refresh', onNoticesRefresh);
});

afterEach(() => {
  cleanup();
  window.removeEventListener('notifications:refresh', onNoticesRefresh);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useAppointmentChange', () => {
  test('sends the change in the language of the page', async () => {
    mockFetch.mockResolvedValue(Response.json({ action: 'RESCHEDULED' }));

    await change();

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/therapeutic-appointments/bookings/appointment-1?locale=es',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify(newHour),
      }),
    );
  });

  test.each(['RESCHEDULED', 'CANCELLED'])(
    'refreshes the page and the notices after %s',
    async (action) => {
      mockFetch.mockResolvedValue(Response.json({ action }));

      await change();

      expect(showOutcome).toHaveBeenCalledExactlyOnceWith(action);
      expect(onSaved).toHaveBeenCalledOnce();
      expect(mockRouter.refresh).toHaveBeenCalledOnce();
      expect(onNoticesRefresh).toHaveBeenCalledOnce();
    },
  );

  test.each([
    {
      errorCode: 'AppointmentSlotUnavailableError',
      outcome: 'SLOT_UNAVAILABLE',
    },
    {
      errorCode: 'TooManyRequestsError',
      status: 429,
      outcome: 'TOO_MANY_REQUESTS',
    },
    { errorCode: 'AppointmentNotFoundError', outcome: 'FAILED' },
    { errorCode: undefined, outcome: 'FAILED' },
  ])(
    'answers $outcome to the error $errorCode and saves nothing',
    async ({ errorCode, status = 409, outcome }) => {
      mockFetch.mockResolvedValue(
        Response.json({ error: 'Rejected', errorCode }, { status }),
      );

      await change();

      expect(showOutcome).toHaveBeenCalledExactlyOnceWith(outcome);
      expectNothingSaved();
    },
  );

  test('fails without breaking when there is no connection', async () => {
    mockFetch.mockRejectedValue(new Error('Offline'));

    await change();

    expect(showOutcome).toHaveBeenCalledExactlyOnceWith('FAILED');
    expect(console.error).toHaveBeenCalledOnce();
    expectNothingSaved();
  });

  test('is saving only until the answer arrives', async () => {
    const { promise, resolve } = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(promise);

    const result = await change();
    expect(result.current.isSaving).toBe(true);

    await act(async () => resolve(Response.json({ action: 'CANCELLED' })));
    expect(result.current.isSaving).toBe(false);
  });
});
