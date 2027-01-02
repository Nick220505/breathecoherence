import { MAX_ENCODED_IMAGE_LENGTH } from '@/features/products/constants';

const MAX_IMAGE_SIDE_PIXELS = 1200;
const IMAGE_QUALITY = 0.85;

export async function readProductImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    MAX_IMAGE_SIDE_PIXELS / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(bitmap.width * scale);
  canvas.height = Math.ceil(bitmap.height * scale);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webpImage = canvas.toDataURL('image/webp', IMAGE_QUALITY);
  return webpImage.length <= MAX_ENCODED_IMAGE_LENGTH
    ? webpImage
    : canvas.toDataURL('image/jpeg', IMAGE_QUALITY);
}
