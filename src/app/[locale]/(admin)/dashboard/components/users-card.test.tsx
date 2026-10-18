import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi, beforeEach } from 'vitest';

import { UsersCard } from './users-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/users/service', () => ({
  userService: {
    getCount: vi.fn().mockResolvedValue(25),
  },
}));

describe('UsersCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders user count', async () => {
    const { userService } = await import('@/features/users/service');
    vi.mocked(userService.getCount).mockResolvedValue(30);

    const Component = await UsersCard();
    render(Component);

    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('usersLabel')).toBeInTheDocument();
  });
});
