import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { FeaturesSection } from './features-section';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('FeaturesSection', () => {
  test('renders features section with title', async () => {
    render(await FeaturesSection());

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders feature cards', async () => {
    render(await FeaturesSection());

    expect(screen.getByText('geometry.title')).toBeInTheDocument();
    expect(screen.getByText('essences.title')).toBeInTheDocument();
    expect(screen.getByText('harmony.title')).toBeInTheDocument();
  });

  test('renders feature icons', async () => {
    render(await FeaturesSection());

    expect(screen.getByText('🔮')).toBeInTheDocument();
    expect(screen.getByText('🌸')).toBeInTheDocument();
    expect(screen.getByText('✨')).toBeInTheDocument();
  });
});
