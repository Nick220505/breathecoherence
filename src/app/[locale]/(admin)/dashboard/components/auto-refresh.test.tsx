import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { AutoRefresh } from './auto-refresh';

const { mockRouter } = vi.hoisted(() => ({
  mockRouter: { refresh: vi.fn() },
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => mockRouter }));

const setVisibility = (visibilityState: DocumentVisibilityState) =>
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilityState);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  mockRouter.refresh.mockClear();
});

describe('AutoRefresh', () => {
  test('refreshes every 30 seconds while the tab is visible', () => {
    setVisibility('visible');
    const { unmount } = render(<AutoRefresh />);

    expect(mockRouter.refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(mockRouter.refresh).toHaveBeenCalledTimes(2);

    unmount();
    vi.advanceTimersByTime(60_000);
    expect(mockRouter.refresh).toHaveBeenCalledTimes(2);
  });

  test('waits while the tab is hidden and refreshes when it is back', () => {
    setVisibility('hidden');
    render(<AutoRefresh />);

    vi.advanceTimersByTime(60_000);
    expect(mockRouter.refresh).not.toHaveBeenCalled();

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
  });

  test('waits while there is no connection', () => {
    setVisibility('visible');
    const isOnline = vi.spyOn(navigator, 'onLine', 'get');
    isOnline.mockReturnValue(false);
    render(<AutoRefresh />);

    vi.advanceTimersByTime(60_000);
    expect(mockRouter.refresh).not.toHaveBeenCalled();

    isOnline.mockReturnValue(true);
    vi.advanceTimersByTime(30_000);
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
  });
});
