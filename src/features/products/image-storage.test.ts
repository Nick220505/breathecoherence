import { beforeEach, describe, expect, test, vi } from 'vitest';

import { deletePublicFile, uploadPublicFile } from '@/lib/blob';

import { InvalidProductImageError } from './errors';
import { deleteProductImage, uploadProductImage } from './image-storage';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/blob', () => ({
  deletePublicFile: vi.fn(),
  uploadPublicFile: vi.fn(),
}));

const imageUrl = 'https://store.public.blob.vercel-storage.com/products/a.webp';

beforeEach(() => {
  vi.resetAllMocks();
});

describe('uploadProductImage', () => {
  test.each(['png', 'jpeg', 'webp'])(
    'uploads the decoded %s and returns its URL',
    async (extension) => {
      vi.mocked(uploadPublicFile).mockResolvedValue(imageUrl);
      const content = Buffer.from('photo');

      const uploadedUrl = await uploadProductImage(
        `data:image/${extension};base64,${content.toString('base64')}`,
      );

      expect(uploadedUrl).toBe(imageUrl);
      expect(uploadPublicFile).toHaveBeenCalledWith({
        pathname: expect.stringMatching(
          new RegExp(`^products/[0-9a-f-]{36}\\.${extension}$`),
        ),
        content,
        contentType: `image/${extension}`,
      });
    },
  );

  test.each(['', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,'])(
    'rejects %j without uploading it',
    async (image) => {
      await expect(uploadProductImage(image)).rejects.toThrow(
        InvalidProductImageError,
      );
      expect(uploadPublicFile).not.toHaveBeenCalled();
    },
  );
});

describe('deleteProductImage', () => {
  test('deletes the file', async () => {
    await deleteProductImage(imageUrl);

    expect(deletePublicFile).toHaveBeenCalledWith(imageUrl);
  });

  test('does nothing without a photo', async () => {
    await deleteProductImage(null);

    expect(deletePublicFile).not.toHaveBeenCalled();
  });

  test('does not fail when the file cannot be deleted', async () => {
    const logError = vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(deletePublicFile).mockRejectedValue(new Error('Unavailable'));

    await expect(deleteProductImage(imageUrl)).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledTimes(1);
  });
});
