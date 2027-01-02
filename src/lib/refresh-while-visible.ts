/**
 * Calls `refresh` on every interval while the tab is visible, and once more
 * when the person comes back to it. Returns the function that stops it.
 */
export function refreshWhileVisible(
  refresh: () => void,
  intervalMilliseconds: number,
): () => void {
  const refreshIfVisible = () => {
    if (document.visibilityState === 'visible') refresh();
  };

  const intervalId = window.setInterval(refreshIfVisible, intervalMilliseconds);
  document.addEventListener('visibilitychange', refreshIfVisible);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', refreshIfVisible);
  };
}
