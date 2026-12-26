import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { BackupCodes } from './backup-codes';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderCodes = () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <BackupCodes codes={['first-code', 'second-code']} onDone={onDone} />
    </NextIntlClientProvider>,
  );
  return { onDone, user };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('BackupCodes', () => {
  test('shows every code and copies one per line', async () => {
    const { user } = renderCodes();
    expect(
      screen.getAllByRole('listitem').map(({ textContent }) => textContent),
    ).toEqual(['first-code', 'second-code']);

    await user.click(screen.getByRole('button', { name: 'Copy codes' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Codes copied.'),
    );
    expect(await navigator.clipboard.readText()).toBe(
      'first-code\nsecond-code',
    );
  });

  test('says how to save them when the browser does not let it copy', async () => {
    const { onDone, user } = renderCodes();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('Not allowed', 'NotAllowedError'),
    );

    await user.click(screen.getByRole('button', { name: 'Copy codes' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'We could not copy the codes. Select them and copy them yourself.',
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByText('first-code')).toBeVisible();
    expect(onDone).not.toHaveBeenCalled();
  });

  test('leaves only when the person says that they saved them', async () => {
    const { onDone, user } = renderCodes();

    await user.click(screen.getByRole('button', { name: 'I saved them' }));

    expect(onDone).toHaveBeenCalledOnce();
  });
});
