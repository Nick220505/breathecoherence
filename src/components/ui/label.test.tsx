import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';

import { Label } from './label';

afterEach(cleanup);

describe('Label', () => {
  test('names its control and moves to it when it is clicked', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="terms">I accept</Label>
        <input id="terms" type="checkbox" />
      </>,
    );

    await user.click(screen.getByText('I accept'));

    expect(screen.getByRole('checkbox', { name: 'I accept' })).toBeChecked();
  });
});
