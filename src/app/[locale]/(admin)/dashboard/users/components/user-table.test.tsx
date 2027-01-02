import { render, screen, within, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { UserSummary } from '@/features/users/types';

import { UserTable } from './user-table';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { admin: {} },
}));

afterEach(() => {
  cleanup();
});

describe('UserTable', () => {
  const mockUsers: UserSummary[] = [
    {
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'USER',
      banned: false,
      banReason: null,
      createdAt: new Date('2024-01-01T10:00:00Z'),
      updatedAt: new Date('2024-01-01T10:00:00Z'),
    },
    {
      id: '2',
      name: 'Jane Smith',
      email: 'jane@example.com',
      role: 'ADMIN',
      banned: false,
      banReason: null,
      createdAt: new Date('2024-01-02T10:00:00Z'),
      updatedAt: new Date('2024-01-02T10:00:00Z'),
    },
  ];

  test('renders table with users', () => {
    render(<UserTable users={mockUsers} />);

    mockUsers.forEach((user) => {
      expect(screen.getByText(user.name)).toBeInTheDocument();
      expect(screen.getByText(user.email)).toBeInTheDocument();
    });
  });

  test('renders role badges correctly', () => {
    render(<UserTable users={mockUsers} />);

    const userRow = screen.getByText('John Doe').closest('tr');
    const adminRow = screen.getByText('Jane Smith').closest('tr');

    if (userRow) {
      const userBadge = within(userRow).getByText('roles.user');
      expect(userBadge).toBeInTheDocument();
    }

    if (adminRow) {
      const adminBadge = within(adminRow).getByText('roles.admin');
      expect(adminBadge).toBeInTheDocument();
    }
  });

  test('renders the actions of each user', () => {
    render(<UserTable users={mockUsers} />);

    const buttons = screen.getAllByRole('button');
    const iconButtons = buttons.filter(
      (button) => button.querySelector('svg') !== null,
    );

    expect(iconButtons.length).toBe(mockUsers.length * 3);
  });

  test('shows who is suspended, why, and how to reactivate the account', () => {
    render(
      <UserTable
        users={[
          { ...mockUsers[0], banned: true, banReason: 'Left the team' },
          mockUsers[1],
        ]}
      />,
    );

    const suspendedRow = screen.getByRole('row', { name: /John Doe/ });
    const activeRow = screen.getByRole('row', { name: /Jane Smith/ });
    expect(within(suspendedRow).getByText('suspended')).toBeInTheDocument();
    expect(within(suspendedRow).getByText('Left the team')).toBeInTheDocument();
    expect(
      within(suspendedRow).getByRole('button', { name: 'reactivateTooltip' }),
    ).toBeInTheDocument();
    expect(within(activeRow).queryByText('suspended')).not.toBeInTheDocument();
    expect(
      within(activeRow).getByRole('button', { name: 'suspendTooltip' }),
    ).toBeInTheDocument();
  });

  test('renders empty table when no users', () => {
    render(<UserTable users={[]} />);

    const table = screen.getByRole('table');
    expect(table).toBeInTheDocument();
  });
});
