import { afterEach, describe, expect, test, vi } from 'vitest';

import { MAX_ENCODED_IMAGE_LENGTH } from '@/features/products/constants';

import { readProductImage } from './read-product-image';

const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });

const mockImageSize = (width: number, height: number) =>
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn().mockResolvedValue({ width, height, close: vi.fn() }),
  );

const mockCanvas = (encodeImage: (type?: string) => string) => {
  const drawImage = vi.fn();
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ drawImage }),
      toDataURL: encodeImage,
    }),
  });
  return drawImage;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('readProductImage', () => {
  test('shrinks a large photo to 1200 pixels on its longest side', async () => {
    mockImageSize(4_000, 3_000);
    const drawImage = mockCanvas((type) => `data:${type};base64,AAAA`);

    const image = await readProductImage(file);

    expect(image).toBe('data:image/webp;base64,AAAA');
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1_200, 900);
  });

  test('keeps the size of a small photo', async () => {
    mockImageSize(300, 200);
    const drawImage = mockCanvas((type) => `data:${type};base64,AAAA`);

    await readProductImage(file);

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 300, 200);
  });

  test('uses jpeg when the browser returns an image that is too heavy', async () => {
    mockImageSize(1_200, 1_200);
    mockCanvas((type) =>
      type === 'image/webp'
        ? `data:image/png;base64,${'A'.repeat(MAX_ENCODED_IMAGE_LENGTH)}`
        : `data:${type};base64,AAAA`,
    );

    expect(await readProductImage(file)).toBe('data:image/jpeg;base64,AAAA');
  });
});
