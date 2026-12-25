import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { UserSummary } from '@/features/users/types';

import { ReactivateUserDialog } from './reactivate-user-dialog';

const { mockUnbanUser, mockRefresh } = vi.hoisted(() => ({
  mockUnbanUser: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) => key === 'errors.AdminRoleRequiredError',
    }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
vi.mock('@/lib/auth-client', () => ({
  authClient: { admin: { unbanUser: mockUnbanUser } },
}));

const user: UserSummary = {
  id: '1',
  name: 'John Doe',
  email: 'john@example.com',
  role: 'EMPLOYEE',
  banned: true,
  banReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const onOpenChange = vi.fn();

describe('ReactivateUserDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUnbanUser.mockResolvedValue({ data: {}, error: null });
    render(
      <ReactivateUserDialog user={user} open onOpenChange={onOpenChange} />,
    );
  });

  afterEach(cleanup);

  test('reactivates the account and refreshes the list', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'reactivate' }));

    expect(mockUnbanUser).toHaveBeenCalledWith({ userId: '1' });
    expect(toast.success).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockRefresh).toHaveBeenCalled();
  });

  test.each([
    {
      code: 'AdminRoleRequiredError',
      message: 'errors.AdminRoleRequiredError',
    },
    { code: 'UNKNOWN', message: 'error' },
  ])('stays open and explains $code', async ({ code, message }) => {
    mockUnbanUser.mockResolvedValue({ data: null, error: { code } });

    await userEvent.click(screen.getByRole('button', { name: 'reactivate' }));

    expect(toast.error).toHaveBeenCalledWith(message);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('explains a lost connection', async () => {
    mockUnbanUser.mockRejectedValue(new Error('offline'));

    await userEvent.click(screen.getByRole('button', { name: 'reactivate' }));

    expect(toast.error).toHaveBeenCalledWith('error');
  });
});
