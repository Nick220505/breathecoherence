import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from './field';
import { Input } from './input';

afterEach(cleanup);

describe('Field', () => {
  test('names the group and moves to the input from its label', async () => {
    const user = userEvent.setup();
    render(
      <FieldSet>
        <FieldLegend>Address</FieldLegend>
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="city">City</FieldLabel>
            <FieldContent>
              <FieldTitle>Florida only</FieldTitle>
              <Input id="city" aria-describedby="city-help" />
              <FieldDescription id="city-help">
                Where we deliver
              </FieldDescription>
            </FieldContent>
          </Field>
        </FieldGroup>
      </FieldSet>,
    );

    expect(screen.getByRole('group', { name: 'Address' })).toBeInTheDocument();
    expect(screen.getByText('Florida only')).toBeInTheDocument();

    await user.click(screen.getByText('City'));

    const input = screen.getByRole('textbox', { name: 'City' });
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription('Where we deliver');
  });
});

describe('FieldSeparator', () => {
  test('shows its text between two lines only when it has one', () => {
    const { container, rerender } = render(<FieldSeparator />);
    expect(container.textContent).toBe('');
    expect(
      container.querySelector('[data-slot="field-separator-content"]'),
    ).not.toBeInTheDocument();

    rerender(<FieldSeparator>or</FieldSeparator>);
    expect(screen.getByText('or')).toBeInTheDocument();
  });
});

describe('FieldError', () => {
  test.each([
    ['there are no errors', undefined],
    ['the list is empty', []],
    ['the error has no message', [{}]],
    ['the field is valid', [undefined]],
  ])('shows nothing when %s', (_name, errors) => {
    render(<FieldError errors={errors} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('announces one error as plain text', () => {
    render(<FieldError errors={[{ message: 'Enter a city' }]} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a city');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('says a repeated error only once', () => {
    render(
      <FieldError
        errors={[{ message: 'Enter a city' }, { message: 'Enter a city' }]}
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe('Enter a city');
  });

  test('lists several errors', () => {
    render(
      <FieldError
        errors={[
          { message: 'Too short' },
          undefined,
          { message: 'Add a number' },
        ]}
      />,
    );

    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['Too short', 'Add a number']);
  });

  test('prefers its own text over the errors of the field', () => {
    render(
      <FieldError errors={[{ message: 'Too short' }]}>
        That code has expired
      </FieldError>,
    );

    expect(screen.getByRole('alert').textContent).toBe('That code has expired');
  });
});
