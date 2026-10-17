import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { MobileSidebar } from './mobile-sidebar';

vi.mock('./sidebar-header', () => ({
  SidebarHeader: () => <div data-testid="sidebar-header">Header</div>,
}));

vi.mock('./sidebar-nav', () => ({
  SidebarNav: () => <div data-testid="sidebar-nav">Nav</div>,
}));

afterEach(() => {
  cleanup();
});

describe('MobileSidebar', () => {
  test('renders sidebar header and nav', () => {
    render(<MobileSidebar />);

    expect(screen.getByTestId('sidebar-header')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-nav')).toBeInTheDocument();
  });
});
