import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { FeaturesSection } from './features-section';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

afterEach(() => {
  cleanup();
});

describe('FeaturesSection', () => {
  test('renders features section with title', () => {
    render(<FeaturesSection />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders feature cards', () => {
    render(<FeaturesSection />);

    expect(screen.getByText('geometry.title')).toBeInTheDocument();
    expect(screen.getByText('essences.title')).toBeInTheDocument();
    expect(screen.getByText('harmony.title')).toBeInTheDocument();
  });

  test('renders feature icons', () => {
    render(<FeaturesSection />);

    expect(screen.getByText('🔮')).toBeInTheDocument();
    expect(screen.getByText('🌸')).toBeInTheDocument();
    expect(screen.getByText('✨')).toBeInTheDocument();
  });
});
