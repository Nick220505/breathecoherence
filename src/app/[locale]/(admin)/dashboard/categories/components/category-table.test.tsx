import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { getFirst } from '@/lib/get-first';

import { CategoryTable } from './category-table';

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('./delete-category-dialog', () => ({
  DeleteCategoryDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="delete-category-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

vi.mock('./category-form-dialog', () => ({
  CategoryFormDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="category-form-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CategoryTable', () => {
  const mockCategories = [
    {
      id: '1',
      name: 'Category A',
      description: 'Description A',
      slug: null,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    },
    {
      id: '2',
      name: 'Category B',
      description: 'Description B',
      slug: null,
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
    },
  ];

  test('renders table with categories', () => {
    render(<CategoryTable categories={mockCategories} canManageCategories />);

    expect(screen.getByText('Category A')).toBeInTheDocument();
    expect(screen.getByText('Category B')).toBeInTheDocument();
    expect(screen.getByText('Description A')).toBeInTheDocument();
    expect(screen.getByText('Description B')).toBeInTheDocument();
  });

  test('opens delete dialog when delete button is clicked', async () => {
    const user = userEvent.setup();
    render(<CategoryTable categories={mockCategories} canManageCategories />);

    const deleteButtons = screen.getAllByRole('button');
    await user.click(getFirst(deleteButtons.slice(1)));

    expect(screen.getByTestId('delete-category-dialog')).toBeInTheDocument();
  });

  test('hides the actions from staff who cannot manage categories', () => {
    render(
      <CategoryTable categories={mockCategories} canManageCategories={false} />,
    );

    expect(screen.getByText('Category A')).toBeInTheDocument();
    expect(screen.queryByText('actions')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
