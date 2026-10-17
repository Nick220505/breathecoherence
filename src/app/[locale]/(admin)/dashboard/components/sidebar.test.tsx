import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { Sidebar } from './sidebar';

vi.mock('./sidebar-header', () => ({
  SidebarHeader: () => <div data-testid="sidebar-header">Header</div>,
}));

vi.mock('./sidebar-nav', () => ({
  SidebarNav: () => <div data-testid="sidebar-nav">Nav</div>,
}));

describe('Sidebar', () => {
  test('renders sidebar with header and nav', () => {
    render(<Sidebar />);

    expect(screen.getByTestId('sidebar-header')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-nav')).toBeInTheDocument();
  });
});
