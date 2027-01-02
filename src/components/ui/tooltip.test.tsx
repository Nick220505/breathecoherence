import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

const renderTooltip = () =>
  render(
    <Tooltip>
      <TooltipTrigger>Minimum stock</TooltipTrigger>
      <TooltipContent>We warn you below this number</TooltipContent>
    </Tooltip>,
  );

const help = 'We warn you below this number';

afterEach(cleanup);

describe('Tooltip', () => {
  test('explains the control while the pointer is over it', async () => {
    const user = userEvent.setup();
    renderTooltip();
    expect(screen.queryByText(help)).not.toBeInTheDocument();

    await user.hover(screen.getByRole('button', { name: 'Minimum stock' }));
    expect(await screen.findByText(help)).toBeInTheDocument();

    await user.unhover(screen.getByRole('button', { name: 'Minimum stock' }));
    await waitFor(() =>
      expect(screen.queryByText(help)).not.toBeInTheDocument(),
    );
  });

  test('explains the control when it gets the focus and hides with Escape', async () => {
    const user = userEvent.setup();
    renderTooltip();

    await user.tab();
    expect(await screen.findByText(help)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByText(help)).not.toBeInTheDocument(),
    );
  });
});
