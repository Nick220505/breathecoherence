import 'server-only';

import { deletePublicFile, uploadPublicFile } from '@/lib/blob';
import { reportError } from '@/lib/error-alerts';

import { InvalidProductImageError } from './errors';

const ENCODED_IMAGE_PATTERN = /^data:(image\/(png|jpeg|webp));base64,(.+)$/;

export async function uploadProductImage(image: string): Promise<string> {
  const encodedImage = ENCODED_IMAGE_PATTERN.exec(image);
  if (!encodedImage) throw new InvalidProductImageError();

  const [, contentType, extension, content] = encodedImage;
  const imageUrl = await uploadPublicFile({
    pathname: `products/${crypto.randomUUID()}.${extension}`,
    content: Buffer.from(content, 'base64'),
    contentType,
  });
  return imageUrl;
}

export async function deleteProductImage(
  imageUrl: string | null,
): Promise<void> {
  if (!imageUrl) return;

  try {
    await deletePublicFile(imageUrl);
  } catch (error) {
    reportError('Failed to delete a product image:', error);
  }
}
