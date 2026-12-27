import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { Sidebar } from './sidebar';

vi.mock('./sidebar-nav', () => ({
  SidebarNav: () => <div data-testid="sidebar-nav">Nav</div>,
}));

test('Sidebar holds the navigation of the dashboard', () => {
  render(<Sidebar />);

  expect(screen.getByTestId('sidebar-nav')).toBeInTheDocument();
});
