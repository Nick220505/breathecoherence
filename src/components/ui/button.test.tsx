import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { Button } from './button';

const onClick = vi.fn();
const onSubmit = vi.fn((event: React.SubmitEvent) => event.preventDefault());

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Button', () => {
  test('can be used with the mouse and the keyboard', async () => {
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Save</Button>);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.keyboard('{Enter}');

    expect(onClick).toHaveBeenCalledTimes(2);
  });

  test('does nothing while it is disabled', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  test('sends a form only when it is a submit button', async () => {
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <Button>Add a line</Button>
        <Button type="submit">Save</Button>
      </form>,
    );

    await user.click(screen.getByRole('button', { name: 'Add a line' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  test('changes its size and look without keeping the default ones', () => {
    render(
      <Button size="icon" variant="link">
        Menu
      </Button>,
    );

    expect(screen.getByRole('button')).toHaveClass('size-10', 'text-brand');
    expect(screen.getByRole('button')).not.toHaveClass('px-4');
    expect(screen.getByRole('button')).not.toHaveClass('bg-primary');
  });
});
