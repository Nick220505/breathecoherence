import { Activity } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import AccountTemplate from './template';

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <AccountTemplate>
      <input aria-label="Current password" />
    </AccountTemplate>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('AccountTemplate', () => {
  test('forgets a typed password when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'safe-password' },
    });

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Current password')).toHaveValue(
      'safe-password',
    );

    rerender(renderPage('hidden'));
    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });
});
