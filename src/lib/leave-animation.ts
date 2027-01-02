export async function playLeaveAnimation(
  element: HTMLElement | null,
): Promise<void> {
  if (!element) return;

  element.dataset.leaving = '';
  await Promise.allSettled(
    element.getAnimations().map((animation) => animation.finished),
  );
}
