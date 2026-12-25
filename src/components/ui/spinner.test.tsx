import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Button } from './button';
import { Spinner } from './spinner';

afterEach(() => {
  cleanup();
});

describe('Spinner', () => {
  test('does not change the name of the button that contains it', () => {
    render(
      <Button>
        <Spinner />
        Saving...
      </Button>,
    );

    expect(
      screen.getByRole('button', { name: 'Saving...' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('announces its label when there is no visible text', () => {
    render(<Spinner role="status" aria-label="Loading" />);

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  test('replaces the default size with the one it receives', () => {
    render(<Spinner role="status" className="size-12" />);

    expect(screen.getByRole('status')).toHaveClass('size-12', 'animate-spin');
    expect(screen.getByRole('status')).not.toHaveClass('size-4');
  });
});
