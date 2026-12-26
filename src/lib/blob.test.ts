import { del, put } from '@vercel/blob';
import { afterEach, expect, test, vi } from 'vitest';

import { deletePublicFile, uploadPublicFile } from './blob';

vi.mock('server-only', () => ({}));
vi.mock('@vercel/blob', () => ({ del: vi.fn(), put: vi.fn() }));

const PHOTO_URL = 'https://store.example.com/products/cube.webp';

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

test('uploads a public file that browsers keep for a year', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  vi.mocked(put).mockResolvedValue({ url: PHOTO_URL } as never);
  const content = Buffer.from('photo');

  const url = await uploadPublicFile({
    pathname: 'products/cube.webp',
    content,
    contentType: 'image/webp',
  });

  expect(url).toBe(PHOTO_URL);
  expect(timeout).toHaveBeenCalledExactlyOnceWith(20_000);
  expect(put).toHaveBeenCalledExactlyOnceWith('products/cube.webp', content, {
    access: 'public',
    contentType: 'image/webp',
    cacheControlMaxAge: 31_536_000,
    abortSignal: timeout.mock.results[0].value,
  });
});

test('deletes a file without waiting forever for the answer', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');

  await deletePublicFile(PHOTO_URL);

  expect(timeout).toHaveBeenCalledExactlyOnceWith(5_000);
  expect(del).toHaveBeenCalledExactlyOnceWith(PHOTO_URL, {
    abortSignal: timeout.mock.results[0].value,
  });
});

test('lets the caller know when the store fails', async () => {
  vi.mocked(put).mockRejectedValue(new Error('Store is down'));
  vi.mocked(del).mockRejectedValue(new Error('Store is down'));

  await expect(
    uploadPublicFile({
      pathname: 'products/cube.webp',
      content: Buffer.from('photo'),
      contentType: 'image/webp',
    }),
  ).rejects.toThrow('Store is down');
  await expect(deletePublicFile(PHOTO_URL)).rejects.toThrow('Store is down');
});
