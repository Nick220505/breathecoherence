import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { MobileMenu } from './mobile-menu';

vi.mock('./language-toggle', () => ({
  LanguageToggle: () => <div data-testid="language-toggle">Lang</div>,
}));

vi.mock('./theme-toggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle">Theme</div>,
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('MobileMenu', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders mobile menu button', () => {
    render(<MobileMenu navigationItems={<div>Nav</div>} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});
