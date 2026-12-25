import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { FormError } from './form-error';

afterEach(cleanup);

test('announces the message', () => {
  render(<FormError message="The email is already registered" />);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'The email is already registered',
  );
});

test('shows nothing without a message', () => {
  render(<FormError />);

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
