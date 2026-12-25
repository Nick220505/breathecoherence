import { describe, expect, test, vi } from 'vitest';

import { playLeaveAnimation } from './leave-animation';

const createElement = (animations: { finished: Promise<unknown> }[]) => {
  const element = {
    dataset: {} as DOMStringMap,
    getAnimations: vi.fn(() => animations),
  };
  return { element, asElement: element as unknown as HTMLElement };
};

describe('playLeaveAnimation', () => {
  test('marks the element and waits until its animation ends', async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    const { element, asElement } = createElement([{ finished: promise }]);
    const onLeave = vi.fn();

    const leaving = playLeaveAnimation(asElement).then(onLeave);
    await Promise.resolve();

    expect(element.dataset.leaving).toBe('');
    expect(onLeave).not.toHaveBeenCalled();

    resolve();
    await leaving;
    expect(onLeave).toHaveBeenCalledOnce();
  });

  test('ends when the animation is cancelled', async () => {
    const { asElement } = createElement([
      { finished: Promise.reject(new Error('cancelled')) },
    ]);

    await expect(playLeaveAnimation(asElement)).resolves.toBeUndefined();
  });

  test('ends right away without an animation or an element', async () => {
    await expect(
      playLeaveAnimation(createElement([]).asElement),
    ).resolves.toBeUndefined();
    await expect(playLeaveAnimation(null)).resolves.toBeUndefined();
  });
});
