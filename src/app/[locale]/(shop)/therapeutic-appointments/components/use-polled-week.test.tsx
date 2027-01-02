import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { usePolledWeek } from './use-polled-week';

const FIRST_WEEK = '2027-01-04';
const SECOND_WEEK = '2027-01-11';
const POLL_INTERVAL_MS = 10_000;

interface PendingRequest {
  weekStart: string;
  signal: AbortSignal;
  resolve: (week: string) => void;
  reject: (error: Error) => void;
}

let requests: PendingRequest[] = [];

const loadWeek = (weekStart: string, signal: AbortSignal) => {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  requests.push({ weekStart, signal, resolve, reject });
  return promise;
};

const renderPolledWeek = () =>
  renderHook(
    ({ weekStart }) =>
      usePolledWeek({
        weekStart,
        initialWeekStart: FIRST_WEEK,
        initialWeek: 'initial',
        intervalMilliseconds: POLL_INTERVAL_MS,
        loadWeek,
      }),
    { initialProps: { weekStart: FIRST_WEEK } },
  );

const answer = (request: PendingRequest, week: string) =>
  act(async () => request.resolve(week));

const fail = (request: PendingRequest) =>
  act(async () => request.reject(new Error('Offline')));

const wait = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

beforeEach(() => {
  requests = [];
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('usePolledWeek', () => {
  test('shows the initial week while it asks for the latest one', async () => {
    const { result } = renderPolledWeek();
    expect(result.current).toMatchObject({
      week: 'initial',
      isLoading: false,
      hasError: false,
    });

    await answer(requests[0], 'latest');

    expect(result.current.week).toBe('latest');
  });

  test('is loading until the new week arrives', async () => {
    const { result, rerender } = renderPolledWeek();
    await answer(requests[0], 'first');

    rerender({ weekStart: SECOND_WEEK });
    expect(requests[1].weekStart).toBe(SECOND_WEEK);
    expect(result.current).toMatchObject({ week: 'first', isLoading: true });

    await answer(requests[1], 'second');
    expect(result.current).toMatchObject({ week: 'second', isLoading: false });
  });

  test('ignores the late answer of a week that is no longer shown', async () => {
    const { result, rerender } = renderPolledWeek();
    rerender({ weekStart: SECOND_WEEK });
    expect(requests[0].signal.aborted).toBe(true);

    await answer(requests[1], 'second');
    await answer(requests[0], 'late');

    expect(result.current).toMatchObject({ week: 'second', isLoading: false });
  });

  test('keeps loading a new week after an error and recovers on the next poll', async () => {
    const { result, rerender } = renderPolledWeek();
    rerender({ weekStart: SECOND_WEEK });

    await fail(requests[1]);
    expect(result.current).toMatchObject({ isLoading: true, hasError: true });
    expect(console.error).toHaveBeenCalledWith(
      `Error loading the week of ${SECOND_WEEK}:`,
      expect.any(Error),
    );

    await wait(POLL_INTERVAL_MS);
    await answer(requests[2], 'second');
    expect(result.current).toMatchObject({
      week: 'second',
      isLoading: false,
      hasError: false,
    });
  });

  test('waits for a slow answer instead of asking again', async () => {
    const { result } = renderPolledWeek();

    await wait(POLL_INTERVAL_MS * 2);
    expect(requests).toHaveLength(1);

    await answer(requests[0], 'slow');
    expect(result.current.week).toBe('slow');

    await wait(POLL_INTERVAL_MS);
    expect(requests).toHaveLength(2);
  });

  test('replaces a request that never answers', async () => {
    const { result } = renderPolledWeek();

    await wait(POLL_INTERVAL_MS * 3);
    expect(requests).toHaveLength(2);
    expect(requests[0].signal.aborted).toBe(true);

    await answer(requests[1], 'latest');
    expect(result.current.week).toBe('latest');
  });

  test('refreshes at once and keeps a local change over an older answer', async () => {
    const { result } = renderPolledWeek();

    act(() => {
      result.current.setWeek((currentWeek) => `${currentWeek} booked`);
      result.current.refresh();
    });
    expect(requests).toHaveLength(2);

    await answer(requests[0], 'older');
    expect(result.current.week).toBe('initial booked');

    await answer(requests[1], 'fresh');
    expect(result.current.week).toBe('fresh');
  });

  test('stops asking and stays silent after it is removed', async () => {
    const { unmount } = renderPolledWeek();

    unmount();
    expect(requests[0].signal.aborted).toBe(true);
    await fail(requests[0]);
    await wait(POLL_INTERVAL_MS * 3);

    expect(requests).toHaveLength(1);
    expect(console.error).not.toHaveBeenCalled();
  });
});
