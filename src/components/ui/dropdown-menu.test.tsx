import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu';

const onSelect = vi.fn();
const onCheck = vi.fn();
const onSort = vi.fn();

const openMenu = async () => {
  const user = userEvent.setup();
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Order 1</DropdownMenuLabel>
          <DropdownMenuItem onClick={onSelect}>
            Print
            <DropdownMenuShortcut>P</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled onClick={onSelect}>
            Refund
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem href="#details">Details</DropdownMenuLinkItem>
        <DropdownMenuCheckboxItem checked onCheckedChange={onCheck}>
          Show totals
        </DropdownMenuCheckboxItem>
        <DropdownMenuRadioGroup value="date" onValueChange={onSort}>
          <DropdownMenuRadioItem value="date">By date</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="price">By price</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Export</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
  await user.click(screen.getByRole('button', { name: 'Actions' }));
  await screen.findByRole('menu');
  return user;
};

const waitUntilClosed = () =>
  waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DropdownMenu', () => {
  test('names its group of options', async () => {
    await openMenu();

    expect(screen.getByRole('group', { name: 'Order 1' })).toBeInTheDocument();
    expect(screen.getByRole('separator')).toBeInTheDocument();
  });

  test('runs the chosen option and closes', async () => {
    const user = await openMenu();

    await user.click(screen.getByRole('menuitem', { name: /Print/ }));

    expect(onSelect).toHaveBeenCalledOnce();
    await waitUntilClosed();
  });

  test('does not run a disabled option', async () => {
    const user = await openMenu();
    const refund = screen.getByRole('menuitem', { name: 'Refund' });

    expect(refund).toHaveAttribute('aria-disabled', 'true');
    await user.click(refund);

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  test('closes after following a link', async () => {
    const user = await openMenu();
    const link = screen.getByRole('menuitem', { name: 'Details' });
    expect(link).toHaveAttribute('href', '#details');

    await user.click(link);

    await waitUntilClosed();
  });

  test('switches an option on and off', async () => {
    const user = await openMenu();
    const totals = screen.getByRole('menuitemcheckbox', {
      name: 'Show totals',
    });
    expect(totals).toBeChecked();

    await user.click(totals);

    expect(onCheck).toHaveBeenCalledWith(false, expect.anything());
  });

  test('chooses one option of a group', async () => {
    const user = await openMenu();
    expect(
      screen.getByRole('menuitemradio', { name: 'By date' }),
    ).toBeChecked();
    const byPrice = screen.getByRole('menuitemradio', { name: 'By price' });
    expect(byPrice).not.toBeChecked();

    await user.click(byPrice);

    expect(onSort).toHaveBeenCalledWith('price', expect.anything());
  });

  test('opens a submenu with the keyboard', async () => {
    const user = await openMenu();

    await user.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: 'More' })).toHaveFocus(),
    );
    await user.keyboard('{ArrowRight}');

    expect(
      await screen.findByRole('menuitem', { name: 'Export' }),
    ).toBeInTheDocument();
  });
});
