import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { LanguageToggleLoading } from './language-toggle-loading';

afterEach(cleanup);

describe('LanguageToggleLoading', () => {
  test('keeps the place of the button without announcing anything', () => {
    const { container } = render(<LanguageToggleLoading />);

    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild).toHaveClass('h-9', 'w-9');
  });
});
