import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Alert, AlertDescription, AlertTitle } from './alert';

afterEach(cleanup);

describe('Alert', () => {
  test('announces its title and description', () => {
    render(
      <Alert>
        <AlertTitle>Payment failed</AlertTitle>
        <AlertDescription>Try another card.</AlertDescription>
      </Alert>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Payment failedTry another card.',
    );
  });

  test('stands out when it reports an error', () => {
    render(<Alert variant="destructive">Payment failed</Alert>);

    expect(screen.getByRole('alert')).toHaveClass('text-destructive');
  });

  test('can be a quiet notice', () => {
    render(<Alert role="status">Saved</Alert>);

    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
