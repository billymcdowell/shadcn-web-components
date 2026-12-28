/**
 * Waits for the exit animation of `element` and its light DOM descendants.
 * Call it once the closing styles apply (after `updateComplete`), then hide or
 * remove the element.
 *
 * Resolves at once under reduced motion, and when nothing is animating. It also
 * resolves if the animation is cancelled, so check that the element is still
 * meant to close.
 */
export async function exitAnimation(element: Element): Promise<void> {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ending = element
    .getAnimations({ subtree: true })
    // A spinner inside the closing element would otherwise keep it open.
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
  await Promise.allSettled(ending.map((animation) => animation.finished));
}
