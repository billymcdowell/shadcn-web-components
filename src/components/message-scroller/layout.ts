/**
 * The arithmetic of a transcript's scroll position. Nothing here touches the
 * page. Lengths are CSS pixels, and positions count from the top of what
 * scrolls.
 */

export type ScrollAlign = 'start' | 'center' | 'end' | 'nearest';

export type ScrollPosition = 'start' | 'end' | 'last-anchor';

/**
 * What the transcript holds on to while its layout changes: the end, a row, or
 * whatever the reader is looking at.
 *
 * - `following`: at the end, and new output is kept in view.
 * - `end`: at the end, through changes of size but not for new rows.
 * - `anchored`: a new turn held near the top.
 * - `jump`: a row that was asked for.
 * - `free`: where the reader is.
 */
export type ScrollMode = 'following' | 'end' | 'anchored' | 'jump' | 'free';

export interface Span {
  top: number;
  height: number;
}

export interface View extends Span {
  padStart: number;
  padEnd: number;
}

/** The scroll position that puts `item` at `align` in the view. */
export function scrollTarget(item: Span, view: View, align: ScrollAlign, margin: number): number {
  const start = item.top - view.padStart - margin;
  const end = item.top + item.height - view.height + view.padEnd + margin;
  let target = start;
  if (align === 'end') target = end;
  else if (align === 'center') {
    const room = Math.max(0, view.height - view.padStart - view.padEnd);
    target = item.top - view.padStart - (room - item.height) / 2 - margin;
  } else if (align === 'nearest') {
    const inside = item.top >= view.top + view.padStart && item.top + item.height <= view.top + view.height - view.padEnd;
    if (inside) target = view.top;
    else target = item.top < view.top ? start : end;
  }
  return Math.max(0, target);
}

/** How much room to add after the content so that `room` can be scrolled to. */
export const spacerHeight = (room: number, viewport: number, content: number): number =>
  room > 0 ? Math.max(0, Math.ceil(room + viewport - content)) : 0;

/** Where following scrolls to: the end, but not back past a place held open. */
export const followTarget = (content: number, viewport: number, room: number): number =>
  Math.max(0, content - viewport, room);

export function scrollableEdges(
  top: number,
  viewport: number,
  content: number,
  threshold: number,
): { start: boolean; end: boolean } {
  return { start: top > threshold, end: content - top - viewport > threshold };
}

/** Where a thread opens. `anchorTop` is the top of its last turn, if it has one. */
export function openingPosition(
  preference: ScrollPosition,
  anchorTop: number | undefined,
  content: number,
  viewport: number,
): 'start' | 'end' | 'anchor' {
  if (preference !== 'last-anchor') return preference;
  return anchorTop !== undefined && content - anchorTop > viewport ? 'anchor' : 'end';
}

export interface ItemChanges<T> {
  /** None of the rows that were there is left: a thread is being opened. */
  initial: boolean;
  /** Rows after the last one that stayed. */
  appended: T[];
  /** Rows before the first one that stayed. */
  prepended: T[];
}

export function itemChanges<T>(previous: readonly T[], next: readonly T[]): ItemChanges<T> {
  const before = new Set(previous);
  const first = next.findIndex((item) => before.has(item));
  if (first < 0) return { initial: true, appended: [], prepended: [] };
  let last = next.length - 1;
  while (!before.has(next[last])) last -= 1;
  return { initial: false, appended: next.slice(last + 1), prepended: next.slice(0, first) };
}

export interface ReaderScroll {
  mode: ScrollMode;
  /** Where the transcript is now, and where it was. */
  top: number;
  last: number;
  /** There is no more than the threshold left below. */
  atEnd: boolean;
  /** It cannot be scrolled further down. */
  atLimit: boolean;
  autoScroll: boolean;
}

export function modeAfterReaderScroll({ mode, top, last, atEnd, atLimit, autoScroll }: ReaderScroll): ScrollMode {
  // The content or the box changed size and the browser pulled the position back.
  if (top <= last && atLimit) return mode;
  return autoScroll && atEnd && top > last ? 'following' : 'free';
}

/** The first index from 0 to `length` for which `holds`, given that all after it hold too. */
export function firstWhere(length: number, holds: (index: number) => boolean): number {
  let low = 0;
  let high = length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (holds(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}
