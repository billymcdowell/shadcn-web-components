import { isRtl } from '../_internal/direction.js';
import { flatParent } from '../_internal/focus.js';

export type Direction = 'ltr' | 'rtl';

/** The direction `element` lays out in, from `dir` or CSS anywhere above it. */
export function getDirection(element: Element = document.documentElement): Direction {
  return isRtl(element) ? 'rtl' : 'ltr';
}

/**
 * Calls `listener` when a `dir` attribute above `element` changes its direction,
 * through shadow roots too. Returns how to stop. It watches where the element is
 * now: ask again after moving it.
 */
export function onDirectionChange(element: Element, listener: (direction: Direction) => void): () => void {
  let current = getDirection(element);
  const observer = new MutationObserver(() => {
    const next = getDirection(element);
    if (next === current) return;
    current = next;
    listener(next);
  });
  const roots = new Set<Node>();
  for (let node: Node | null = element; node; node = flatParent(node)) roots.add(node.getRootNode());
  for (const root of roots) observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['dir'] });
  return () => observer.disconnect();
}
