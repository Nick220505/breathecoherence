import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Badge } from './badge';

afterEach(cleanup);

describe('Badge', () => {
  test('uses the main colour unless another variant is chosen', () => {
    render(
      <>
        <Badge>In stock</Badge>
        <Badge variant="destructive">Out of stock</Badge>
      </>,
    );

    expect(screen.getByText('In stock')).toHaveClass('bg-primary');
    expect(screen.getByText('Out of stock')).toHaveClass('bg-destructive');
    expect(screen.getByText('Out of stock')).not.toHaveClass('bg-primary');
  });

  test('replaces a default style with the one it receives', () => {
    render(<Badge className="px-6">New</Badge>);

    expect(screen.getByText('New')).toHaveClass('px-6');
    expect(screen.getByText('New')).not.toHaveClass('px-2');
  });
});
