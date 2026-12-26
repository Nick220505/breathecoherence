import { Activity } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import AppointmentsTemplate from './template';

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <AppointmentsTemplate>
      <input aria-label="Monday" />
    </AppointmentsTemplate>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('AppointmentsTemplate', () => {
  test('forgets an unsaved schedule when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('Monday'), {
      target: { value: '09:00' },
    });

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Monday')).toHaveValue('09:00');

    rerender(renderPage('hidden'));
    rerender(renderPage('visible'));
    expect(screen.getByLabelText('Monday')).toHaveValue('');
  });
});
