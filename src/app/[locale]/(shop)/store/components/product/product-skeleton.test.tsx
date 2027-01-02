import { render } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ProductSkeleton } from './product-skeleton';

test('ProductSkeleton keeps the place of the picture and the three texts', () => {
  const { container } = render(<ProductSkeleton />);

  expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
});
