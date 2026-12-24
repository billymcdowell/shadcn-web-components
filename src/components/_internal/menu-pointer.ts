import type { Point } from './floating.js';

/** Room above and below a submenu that still counts as heading for it, in pixels. */
const slack = 5;

/**
 * Whether a pointer that moved from `from` to `to` is on its way to `target`: a
 * point inside the triangle of where it was and the near edge of the target. It
 * lets the pointer cross other items on the diagonal to an open submenu.
 */
export function headingTo(from: Point, to: Point, target: DOMRect): boolean {
  const edge = target.left + target.width / 2 > from.x ? target.left : target.right;
  const corners = [from, { x: edge, y: target.top - slack }, { x: edge, y: target.bottom + slack }];
  const sides = corners.map((a, index) => {
    const b = corners[(index + 1) % corners.length];
    return Math.sign((b.x - a.x) * (to.y - a.y) - (b.y - a.y) * (to.x - a.x));
  });
  return !(sides.includes(1) && sides.includes(-1));
}
