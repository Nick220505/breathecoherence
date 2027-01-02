// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { refreshWhileVisible } from './refresh-while-visible';

const INTERVAL_MS = 10_000;

const refresh = vi.fn();
let stopRefreshing: () => void;

const showTab = (visibilityState: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilityState);
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  stopRefreshing = refreshWhileVisible(refresh, INTERVAL_MS);
});

afterEach(() => {
  stopRefreshing();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('refreshWhileVisible', () => {
  test('refreshes on every interval, not before', () => {
    vi.advanceTimersByTime(INTERVAL_MS - 1);
    expect(refresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(INTERVAL_MS * 2);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  test('waits while the tab is hidden and refreshes when it is shown', () => {
    showTab('hidden');
    vi.advanceTimersByTime(INTERVAL_MS * 3);
    expect(refresh).not.toHaveBeenCalled();

    showTab('visible');
    expect(refresh).toHaveBeenCalledOnce();
  });

  test('does nothing more after it stops', () => {
    stopRefreshing();

    showTab('visible');
    vi.advanceTimersByTime(INTERVAL_MS * 3);

    expect(refresh).not.toHaveBeenCalled();
  });
});
