import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { Header } from './index';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('./logo', () => ({
  Logo: () => <div data-testid="logo">Logo</div>,
}));

vi.mock('./navigation-items', () => ({
  NavigationItems: () => <div data-testid="navigation-items">Nav</div>,
}));

vi.mock('./cart-button', () => ({
  CartButton: () => <div data-testid="cart-button">Cart</div>,
}));

vi.mock('./notification-bell', () => ({
  NotificationBell: () => <div data-testid="notification-bell">Bell</div>,
}));

vi.mock('./language-toggle', () => ({
  LanguageToggle: () => <div data-testid="language-toggle">Lang</div>,
}));

vi.mock('./theme-toggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle">Theme</div>,
}));

vi.mock('./session-refresher', () => ({
  SessionRefresher: () => <div data-testid="session-refresher" />,
}));

vi.mock('./locale-saver', () => ({
  LocaleSaver: () => <div data-testid="locale-saver" />,
}));

vi.mock('./user-menu', () => ({
  UserMenu: () => <div data-testid="user-menu">User</div>,
}));

vi.mock('./mobile-menu', () => ({
  MobileMenu: () => <div data-testid="mobile-menu">Mobile</div>,
}));

afterEach(() => {
  cleanup();
});

describe('Header', () => {
  test('renders header with all components', () => {
    render(<Header />);

    expect(screen.getByTestId('logo')).toBeInTheDocument();
    expect(screen.getByTestId('cart-button')).toBeInTheDocument();
    expect(screen.getByTestId('notification-bell')).toBeInTheDocument();
    expect(screen.getByTestId('session-refresher')).toBeInTheDocument();
    expect(screen.getByTestId('locale-saver')).toBeInTheDocument();
    expect(screen.getByTestId('user-menu')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-menu')).toBeInTheDocument();
  });
});
