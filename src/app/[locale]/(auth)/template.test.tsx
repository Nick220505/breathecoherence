import { Activity } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import AuthTemplate from './template';

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <AuthTemplate>
      <input aria-label="Password" />
    </AuthTemplate>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('AuthTemplate', () => {
  test('forgets a typed password when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'safe-password' },
    });

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Password')).toHaveValue('safe-password');

    rerender(renderPage('hidden'));
    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });
});
