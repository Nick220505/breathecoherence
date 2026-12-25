import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { CTASection } from './cta-section';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CTASection', () => {
  test('renders CTA section with title', async () => {
    render(await CTASection());

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders CTA section with description', async () => {
    render(await CTASection());

    expect(screen.getByText('description')).toBeInTheDocument();
  });

  test('renders shop button', async () => {
    render(await CTASection());

    const shopButton = screen.getByText('shop');
    expect(shopButton).toBeInTheDocument();
  });

  test('renders signin button', async () => {
    render(await CTASection());

    const signinButton = screen.getByText('signin');
    expect(signinButton).toBeInTheDocument();
  });
});
