import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { AccountForm } from './account-form';

const { mockUpdateUser, mockRefresh } = vi.hoisted(() => ({
  mockUpdateUser: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { updateUser: mockUpdateUser },
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

describe('AccountForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test('saves the new name', async () => {
    const user = userEvent.setup();
    mockUpdateUser.mockResolvedValue({ error: null });
    render(<AccountForm name="Camila" />);

    await user.type(screen.getByLabelText('name'), ' Torres');
    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByRole('status')).toHaveTextContent('success');
    expect(mockUpdateUser).toHaveBeenCalledWith({ name: 'Camila Torres' });
    expect(mockRefresh).toHaveBeenCalled();
  });

  test('does not save an empty name', async () => {
    const user = userEvent.setup();
    render(<AccountForm name="Camila" />);

    await user.clear(screen.getByLabelText('name'));
    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(
      await screen.findByText('validation.nameRequired'),
    ).toBeInTheDocument();
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  test.each([
    ['the server rejects it', () => Promise.resolve({ error: {} })],
    ['the connection fails', () => Promise.reject(new Error('offline'))],
  ])('shows an error when %s', async (_reason, answer) => {
    const user = userEvent.setup();
    mockUpdateUser.mockImplementation(answer);
    render(<AccountForm name="Camila" />);

    await user.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
    await waitFor(() => expect(mockRefresh).not.toHaveBeenCalled());
  });
});
