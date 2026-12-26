import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Separator } from './separator';

afterEach(cleanup);

describe('Separator', () => {
  test('is only decoration for a screen reader', () => {
    render(<Separator data-testid="line" />);

    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(screen.getByTestId('line')).not.toHaveAttribute('aria-orientation');
  });

  test.each(['horizontal', 'vertical'] as const)('can be %s', (orientation) => {
    render(<Separator orientation={orientation} data-testid="line" />);

    expect(screen.getByTestId('line')).toHaveAttribute(
      'data-orientation',
      orientation,
    );
  });
});
