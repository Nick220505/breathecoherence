import { Activity } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import DashboardTemplate from './template';

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <DashboardTemplate>
      <input aria-label="Product name" />
    </DashboardTemplate>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('DashboardTemplate', () => {
  test('forgets an unsaved change when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('Product name'), {
      target: { value: 'Lavender candle' },
    });

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Product name')).toHaveValue(
      'Lavender candle',
    );

    rerender(renderPage('hidden'));
    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Product name')).toHaveValue('');
  });
});
