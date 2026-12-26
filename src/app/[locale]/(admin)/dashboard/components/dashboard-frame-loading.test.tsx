import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { DashboardFrameLoading } from './dashboard-frame-loading';

afterEach(cleanup);

test('shows nothing of the dashboard before the session is checked', () => {
  const { container } = render(<DashboardFrameLoading />);

  expect(container).toHaveTextContent('');
  expect(
    container.querySelectorAll('[data-slot="skeleton"]').length,
  ).toBeGreaterThan(0);
});
