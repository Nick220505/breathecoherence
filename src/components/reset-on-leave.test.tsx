import { Activity, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { ResetOnLeave } from './reset-on-leave';

const DraftForm = () => {
  const [draft, setDraft] = useState('');

  return (
    <input
      aria-label="draft"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
    />
  );
};

const renderPage = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <ResetOnLeave>
      <DraftForm />
    </ResetOnLeave>
  </Activity>
);

afterEach(() => {
  cleanup();
});

describe('ResetOnLeave', () => {
  test('forgets what was typed when the person leaves the page', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('draft'), {
      target: { value: 'secret' },
    });

    rerender(renderPage('hidden'));
    expect(screen.getByLabelText('draft')).toHaveValue('');

    rerender(renderPage('visible'));
    expect(screen.getByLabelText('draft')).toHaveValue('');
  });

  test('keeps what was typed while the page is open', () => {
    const { rerender } = render(renderPage('visible'));
    fireEvent.change(screen.getByLabelText('draft'), {
      target: { value: 'draft' },
    });

    rerender(renderPage('visible'));

    expect(screen.getByLabelText('draft')).toHaveValue('draft');
  });
});
