import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './card';

afterEach(cleanup);

describe('Card', () => {
  test('keeps its parts in reading order', () => {
    render(
      <Card role="region" aria-label="Order">
        <CardHeader>
          <CardTitle>Order 1</CardTitle>
          <CardDescription>Paid</CardDescription>
          <CardAction>
            <button type="button">Print</button>
          </CardAction>
        </CardHeader>
        <CardContent>Olive</CardContent>
        <CardFooter>Total: $25.00</CardFooter>
      </Card>,
    );

    expect(screen.getByRole('region', { name: 'Order' })).toHaveTextContent(
      'Order 1PaidPrintOliveTotal: $25.00',
    );
    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
  });

  test('replaces the default space with the one it receives', () => {
    render(
      <Card className="py-2">
        <CardContent className="px-2">Olive</CardContent>
      </Card>,
    );

    const content = screen.getByText('Olive');
    expect(content).toHaveClass('px-2');
    expect(content).not.toHaveClass('px-6');
    expect(content.parentElement).toHaveClass('py-2');
    expect(content.parentElement).not.toHaveClass('py-6');
  });
});
