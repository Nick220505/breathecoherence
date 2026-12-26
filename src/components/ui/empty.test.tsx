import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './empty';

afterEach(cleanup);

describe('Empty', () => {
  test('explains what is missing before offering what to do', () => {
    render(
      <Empty role="region" aria-label="Cart">
        <EmptyHeader>
          <EmptyMedia>
            <svg role="img" aria-label="Empty bag" />
          </EmptyMedia>
          <EmptyTitle>Your cart is empty</EmptyTitle>
          <EmptyDescription>Add a product to continue.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <a href="#store">Go to the store</a>
        </EmptyContent>
      </Empty>,
    );

    expect(screen.getByRole('region', { name: 'Cart' })).toHaveTextContent(
      'Your cart is emptyAdd a product to continue.Go to the store',
    );
    expect(screen.getByRole('img', { name: 'Empty bag' })).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '#store');
  });

  test('replaces the default size of the icon with the one it receives', () => {
    render(<EmptyMedia className="size-20">Icon</EmptyMedia>);

    expect(screen.getByText('Icon')).toHaveClass('size-20');
    expect(screen.getByText('Icon')).not.toHaveClass('size-12');
  });
});
