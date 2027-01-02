import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ProductImage } from './index';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div role="img" aria-label={alt} data-src={src} />
  ),
}));

const renderDrawing = (productId: string, isEssence: boolean) => {
  const { container } = render(
    <ProductImage
      productId={productId}
      imageUrl={null}
      isEssence={isEssence}
      sizes="100px"
    />,
  );
  const drawing = container.querySelector('svg');
  expect(drawing).toHaveAttribute('aria-hidden', 'true');
  return drawing?.innerHTML;
};

afterEach(cleanup);

describe('ProductImage', () => {
  test('shows the photo of the product', () => {
    render(
      <ProductImage
        productId="1"
        imageUrl="/photos/pyramid.webp"
        isEssence={false}
        alt="Copper pyramid"
        sizes="100px"
      />,
    );

    expect(screen.getByRole('img', { name: 'Copper pyramid' })).toHaveAttribute(
      'data-src',
      '/photos/pyramid.webp',
    );
  });

  test.each([true, false])(
    'always draws a product without a photo the same way (essence: %s)',
    (isEssence) => {
      expect(renderDrawing('aspen', isEssence)).toBe(
        renderDrawing('aspen', isEssence),
      );
      const drawings = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) =>
        renderDrawing(id, isEssence),
      );
      expect(new Set(drawings).size).toBeGreaterThan(1);
    },
  );
});
