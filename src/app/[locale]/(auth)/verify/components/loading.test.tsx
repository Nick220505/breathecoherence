import '@testing-library/jest-dom/vitest';
import { render, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach } from 'vitest';

import { VerificationLoading } from './loading';

afterEach(() => {
  cleanup();
});

describe('VerificationLoading', () => {
  test('renders loading spinner', () => {
    const { container } = render(<VerificationLoading />);

    const spinner = container.querySelector('div > div');
    expect(spinner).toBeInTheDocument();
  });

  test('renders centered container', () => {
    const { container } = render(<VerificationLoading />);

    const div = container.querySelector('div');
    expect(div).toHaveClass(
      'flex',
      'min-h-screen',
      'items-center',
      'justify-center',
    );
  });
});
