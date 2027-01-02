import { act, cleanup, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { Toaster } from './sonner';

const { mockTheme } = vi.hoisted(() => ({ mockTheme: vi.fn() }));

vi.mock('next-themes', () => ({ useTheme: () => ({ theme: mockTheme() }) }));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  act(() => {
    toast.dismiss();
  });
  cleanup();
  vi.unstubAllGlobals();
});

describe('Toaster', () => {
  test.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'dark'],
    [undefined, 'dark'],
  ])(
    'shows the messages in the theme of the page (%s)',
    async (theme, shownTheme) => {
      mockTheme.mockReturnValue(theme);
      render(<Toaster />);

      act(() => {
        toast.success('Saved');
      });

      const message = await screen.findByText('Saved');
      expect(message.closest('[data-sonner-toaster]')).toHaveAttribute(
        'data-sonner-theme',
        shownTheme,
      );
    },
  );
});
