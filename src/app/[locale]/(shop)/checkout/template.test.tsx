import { Activity } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import CheckoutTemplate from './template';

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <CheckoutTemplate>
      <input aria-label="Address" />
    </CheckoutTemplate>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('CheckoutTemplate', () => {
  test('forgets a typed address when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('Address'), {
      target: { value: '123 Main St' },
    });

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Address')).toHaveValue('123 Main St');

    rerender(renderPage('hidden'));
    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Address')).toHaveValue('');
  });
});
