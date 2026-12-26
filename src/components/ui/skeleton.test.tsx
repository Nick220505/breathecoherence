import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Skeleton } from './skeleton';

afterEach(cleanup);

describe('Skeleton', () => {
  test('takes the shape it receives and keeps pulsing', () => {
    render(<Skeleton className="size-10 rounded-full" data-testid="photo" />);

    expect(screen.getByTestId('photo')).toHaveClass(
      'size-10',
      'rounded-full',
      'animate-pulse',
    );
    expect(screen.getByTestId('photo')).not.toHaveClass('rounded-md');
  });
});
