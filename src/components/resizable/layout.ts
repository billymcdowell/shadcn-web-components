/**
 * The arithmetic of resizable panels, in percentages of the room the panels
 * share. Nothing here touches the page.
 */

/** What a panel may be. `collapsed` is its closed size, if it can close. */
export interface Limits {
  min: number;
  max: number;
  collapsed?: number;
}

const tolerance = 0.001;

export const total = (sizes: number[]): number => sizes.reduce((sum, size) => sum + size, 0);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const isCollapsed = (size: number, limits: Limits): boolean =>
  limits.collapsed !== undefined && size <= limits.collapsed + tolerance;

/** The smallest a panel can be made. */
export const floor = (limits: Limits): number => limits.collapsed ?? limits.min;

/**
 * A size in percent from `30`, `'30%'`, `'200px'` or `'12rem'`, given the room
 * in pixels. Nothing for what is not a size, or cannot be known without room.
 */
export function toPercent(value: number | string | undefined, room: number, rem: number): number | undefined {
  const match = /^\s*(\d*\.?\d+)\s*(%|px|rem)?\s*$/.exec(String(value ?? ''));
  if (!match) return undefined;
  const [, amount, unit = '%'] = match;
  if (unit === '%') return Number(amount);
  if (room <= 0) return undefined;
  return ((Number(amount) * (unit === 'rem' ? rem : 1)) / room) * 100;
}

/** The wanted sizes brought within their limits, filling the room between them. */
export function fit(wanted: number[], limits: Limits[]): number[] {
  const sizes = wanted.map((size, index) => {
    const own = limits[index];
    return isCollapsed(size, own) ? own.collapsed! : clamp(size, own.min, own.max);
  });
  for (let round = 0; round < sizes.length; round += 1) {
    const rest = 100 - total(sizes);
    if (Math.abs(rest) < tolerance) return sizes;
    const free = sizes
      .map((_, index) => index)
      .filter((index) => !isCollapsed(sizes[index], limits[index]))
      .filter((index) => (rest > 0 ? sizes[index] < limits[index].max : sizes[index] > limits[index].min));
    if (!free.length) break;
    const share = total(free.map((index) => sizes[index]));
    for (const index of free) {
      const part = share > 0 ? sizes[index] / share : 1 / free.length;
      sizes[index] = clamp(sizes[index] + rest * part, limits[index].min, limits[index].max);
    }
  }
  // The limits cannot all be met: keep the proportions and fill the room.
  const sum = total(sizes);
  return sum > 0 ? sizes.map((size) => (size / sum) * 100) : sizes.map(() => 100 / sizes.length);
}

/**
 * The layout after the handle behind panel `boundary` has moved by `delta`,
 * positive towards the panels after it. The nearest panel gives way first, then
 * the next. A collapsible panel closes, or opens, once the handle is past
 * halfway between its closed and smallest size.
 */
export function move(start: number[], boundary: number, delta: number, limits: Limits[]): number[] {
  if (!delta) return start;
  const before = start.map((_, index) => index).slice(0, boundary + 1).reverse();
  const after = start.map((_, index) => index).slice(boundary + 1);
  const [growing, shrinking] = delta > 0 ? [before, after] : [after, before];
  if (!growing.length || !shrinking.length) return start;

  const sizes = [...start];
  const room = total(growing.map((index) => Math.max(0, limits[index].max - sizes[index])));
  let need = Math.min(Math.abs(delta), room);

  const [nearest] = growing;
  let opening = 0;
  if (isCollapsed(sizes[nearest], limits[nearest])) {
    opening = limits[nearest].min - sizes[nearest];
    if (need < opening / 2 || opening > room) return start;
    need = Math.max(need, opening);
  }

  let freed = 0;
  for (const index of shrinking) {
    if (freed >= need - tolerance) break;
    const size = sizes[index];
    const own = limits[index];
    if (isCollapsed(size, own)) continue;
    const target = size - (need - freed);
    if (target >= own.min) {
      sizes[index] = target;
      freed = need;
    } else if (
      own.collapsed !== undefined &&
      target <= (own.min + own.collapsed) / 2 &&
      freed + size - own.collapsed <= room + tolerance
    ) {
      sizes[index] = own.collapsed;
      freed += size - own.collapsed;
    } else {
      sizes[index] = Math.min(size, own.min);
      freed += size - sizes[index];
    }
  }
  if (freed < opening - tolerance) return start;

  for (const index of growing) {
    const take = clamp(limits[index].max - sizes[index], 0, freed);
    if (isCollapsed(sizes[index], limits[index]) && index !== nearest) continue;
    sizes[index] += take;
    freed -= take;
  }
  return freed > tolerance ? start : sizes;
}
