import { getTextSeed } from '@/lib/geometry';

const PETAL_HUES = [283, 318, 350, 28, 62, 245];

export function getPetalColor(productId: string): string {
  const hue =
    PETAL_HUES[Math.floor(getTextSeed(productId) / 6) % PETAL_HUES.length];

  return `oklch(0.66 0.15 ${hue})`;
}
