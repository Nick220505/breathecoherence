import { describe, expect, test } from 'vitest';

import {
  getFlowerOfLifeCenters,
  getPetalPath,
  getRingPoints,
  getSeedOfLifeCenters,
  getStarPath,
  getTextSeed,
} from './geometry';

describe('geometry', () => {
  test('places the points of a ring from the top, clockwise', () => {
    expect(getRingPoints(4, 10)).toEqual([
      { x: 0, y: -10 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
      { x: -10, y: 0 },
    ]);
  });

  test('draws the seed of life with seven circles that touch the center', () => {
    const centers = getSeedOfLifeCenters(10);

    expect(centers).toHaveLength(7);
    for (const { x, y } of centers.slice(1))
      expect(Math.hypot(x, y)).toBeCloseTo(10, 1);
  });

  test('draws the flower of life with nineteen different circles', () => {
    const centers = getFlowerOfLifeCenters(10);

    expect(new Set(centers.map(({ x, y }) => `${x}:${y}`)).size).toBe(19);
    for (const { x, y } of centers)
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(20.01);
  });

  test('joins the points of a star and closes it', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];

    expect(getStarPath(points, 1)).toBe('M0 0L1 0M1 0L1 1M1 1L0 0');
  });

  test('draws a petal that ends at its length', () => {
    expect(getPetalPath(100, 40)).toBe(
      'M0 0C20 -22.5 20 -92 0 -100C-20 -92 -20 -22.5 0 0Z',
    );
  });

  test('gives each text always the same number', () => {
    expect(getTextSeed('aspen')).toBe(getTextSeed('aspen'));
    expect(getTextSeed('aspen')).not.toBe(getTextSeed('beech'));
    expect(getTextSeed('')).toBeGreaterThanOrEqual(0);
  });
});
