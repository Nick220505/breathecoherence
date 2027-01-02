import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

afterEach(cleanup);

describe('Table', () => {
  test('is announced as a table with its title, headings and rows', () => {
    render(
      <Table>
        <TableCaption>Orders</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead>Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Olive</TableCell>
            <TableCell>$25.00</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2}>One order</TableCell>
          </TableRow>
        </TableFooter>
      </Table>,
    );

    const table = within(screen.getByRole('table', { name: 'Orders' }));
    expect(
      table.getAllByRole('columnheader').map((heading) => heading.textContent),
    ).toEqual(['Product', 'Total']);
    expect(
      table.getByRole('row', { name: 'Olive $25.00' }),
    ).toBeInTheDocument();
    expect(table.getByRole('cell', { name: 'One order' })).toHaveAttribute(
      'colspan',
      '2',
    );
  });

  test('scrolls inside its own box when it is wider than the screen', () => {
    render(<Table />);

    expect(screen.getByRole('table').parentElement).toHaveClass(
      'overflow-x-auto',
    );
  });
});
