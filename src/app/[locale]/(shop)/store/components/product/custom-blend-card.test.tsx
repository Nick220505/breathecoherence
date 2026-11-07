import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { CustomBlendCard } from './custom-blend-card';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CustomBlendCard', () => {
  test('renders card with title', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders card with subtitle', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });

  test('renders card with description', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('description')).toBeInTheDocument();
  });

  test('renders card with price', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('price')).toBeInTheDocument();
  });

  test('renders CTA button', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('cta')).toBeInTheDocument();
  });

  test('renders custom blend emoji', () => {
    render(<CustomBlendCard />);

    expect(screen.getByText('🌿')).toBeInTheDocument();
  });
});
