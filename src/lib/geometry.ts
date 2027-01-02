export interface Point {
  x: number;
  y: number;
}

const FLOWER_OF_LIFE_RINGS = [-2, -1, 0, 1, 2];
const HASH_START = 2_166_136_261;
const HASH_PRIME = 16_777_619;

const toFixedCoordinate = (value: number): number =>
  Math.round(value * 100) / 100 + 0;

export function getRingPoints(
  count: number,
  radius: number,
  rotation = -90,
): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = ((rotation + (360 / count) * index) * Math.PI) / 180;

    return {
      x: toFixedCoordinate(radius * Math.cos(angle)),
      y: toFixedCoordinate(radius * Math.sin(angle)),
    };
  });
}

export function getSeedOfLifeCenters(radius: number): Point[] {
  return [{ x: 0, y: 0 }, ...getRingPoints(6, radius)];
}

export function getFlowerOfLifeCenters(radius: number): Point[] {
  return FLOWER_OF_LIFE_RINGS.flatMap((column) =>
    FLOWER_OF_LIFE_RINGS.filter((row) => Math.abs(column + row) <= 2).map(
      (row) => ({
        x: toFixedCoordinate(((radius * Math.sqrt(3)) / 2) * column),
        y: toFixedCoordinate(radius * (row + column / 2)),
      }),
    ),
  );
}

export function getStarPath(points: Point[], step: number): string {
  return points
    .map((point, index) => {
      const nextPoint = points[(index + step) % points.length];

      return `M${point.x} ${point.y}L${nextPoint.x} ${nextPoint.y}`;
    })
    .join('');
}

export function getPetalPath(length: number, width: number): string {
  const side = toFixedCoordinate(width / 2);
  const belly = toFixedCoordinate(length * 0.45);
  const tip = toFixedCoordinate(length * 0.92);

  return `M0 0C${side} ${-belly / 2} ${side} ${-tip} 0 ${-length}C${-side} ${-tip} ${-side} ${-belly / 2} 0 0Z`;
}

export function getTextSeed(text: string): number {
  const hash = Array.from(text).reduce(
    (seed, character) =>
      Math.imul(seed ^ (character.codePointAt(0) ?? 0), HASH_PRIME),
    HASH_START,
  );

  return (hash ^ (hash >>> 15)) >>> 0;
}
