import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { CTASection } from './cta-section';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

afterEach(() => {
  cleanup();
});

describe('CTASection', () => {
  test('renders CTA section with title', () => {
    render(<CTASection />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders CTA section with description', () => {
    render(<CTASection />);

    expect(screen.getByText('description')).toBeInTheDocument();
  });

  test('renders shop button', () => {
    render(<CTASection />);

    const shopButton = screen.getByText('shop');
    expect(shopButton).toBeInTheDocument();
  });

  test('renders signin button', () => {
    render(<CTASection />);

    const signinButton = screen.getByText('signin');
    expect(signinButton).toBeInTheDocument();
  });
});
