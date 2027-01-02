import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { ScheduledAppointmentSlot } from '@/features/appointments/types';

import { useAvailableHours } from './use-available-hours';

const TUESDAY = '2027-01-05';
const NEXT_TUESDAY = '2027-01-12';

const mockFetch = vi.fn<typeof fetch>();

const buildSlot = (
  overrides: Partial<ScheduledAppointmentSlot> = {},
): ScheduledAppointmentSlot => ({
  therapistId: 'therapist-1',
  appointmentDate: TUESDAY,
  hour: 9,
  status: 'AVAILABLE',
  ...overrides,
});

const renderHours = (initialDate = TUESDAY) =>
  renderHook(({ date }) => useAvailableHours('therapist-1', date), {
    initialProps: { date: initialDate },
  });

const renderLoadedHours = async () => {
  const view = renderHours();
  await act(async () => undefined);
  return view;
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  mockFetch.mockImplementation(async () => Response.json([buildSlot()]));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useAvailableHours', () => {
  test('offers only the free hours of that therapist on that day', async () => {
    mockFetch.mockResolvedValue(
      Response.json([
        buildSlot({ hour: 9 }),
        buildSlot({ hour: 10, status: 'BOOKED' }),
        buildSlot({ hour: 11, status: 'BLOCKED' }),
        buildSlot({ hour: 12, therapistId: 'therapist-2' }),
        buildSlot({ hour: 13, appointmentDate: '2027-01-06' }),
        buildSlot({ hour: 14 }),
      ]),
    );

    const { result } = await renderLoadedHours();

    expect(result.current.availableHours).toEqual([9, 14]);
    expect(result.current.isLoading).toBe(false);
  });

  test('asks for the week of the day, never from a saved copy', async () => {
    await renderLoadedHours();

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/therapeutic-appointments/availability?weekStart=2027-01-04',
      { cache: 'no-store' },
    );
  });

  test('asks for nothing until there is a day', () => {
    const { result } = renderHours('');

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      availableHours: [],
      isLoading: true,
      isUnavailable: false,
    });
  });

  test('is unavailable after an error, and recovers when it is asked again', async () => {
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const { result } = await renderLoadedHours();
    expect(result.current).toMatchObject({
      isUnavailable: true,
      isLoading: false,
    });

    act(() => result.current.reload());
    expect(result.current).toMatchObject({
      isUnavailable: false,
      isLoading: true,
    });

    await act(async () => undefined);
    expect(result.current).toMatchObject({
      availableHours: [9],
      isLoading: false,
    });
  });

  test('hides the hours at once when they are cleared', async () => {
    const { result } = await renderLoadedHours();

    act(() => result.current.clear());

    expect(result.current.availableHours).toEqual([]);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  test.each([
    {
      name: 'answer',
      settle: ({ resolve }: PromiseWithResolvers<Response>) =>
        resolve(Response.json([buildSlot({ hour: 16 })])),
    },
    {
      name: 'error',
      settle: ({ reject }: PromiseWithResolvers<Response>) =>
        reject(new Error('Offline')),
    },
  ])(
    'ignores the late $name of a day that is no longer chosen',
    async ({ settle }) => {
      const lateRequest = Promise.withResolvers<Response>();
      mockFetch.mockReturnValueOnce(lateRequest.promise);
      mockFetch.mockResolvedValueOnce(
        Response.json([buildSlot({ appointmentDate: NEXT_TUESDAY, hour: 8 })]),
      );
      const { result, rerender } = renderHours();

      rerender({ date: NEXT_TUESDAY });
      await act(async () => undefined);
      await act(async () => settle(lateRequest));

      expect(result.current).toMatchObject({
        availableHours: [8],
        isUnavailable: false,
      });
      expect(console.error).not.toHaveBeenCalled();
    },
  );
});
