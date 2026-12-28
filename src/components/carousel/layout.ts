/** Where the slides of a carousel are and where it can stop, along its axis. */
export interface CarouselLayout {
  /** The slides that take up room. */
  items: HTMLElement[];
  /** Where each slide's content starts, from the start of the first, and its size. */
  boxes: { start: number; size: number }[];
  /** The size of the view. */
  view: number;
  /** The scroll positions it can stop at, in order. */
  offsets: number[];
  /** For each slide, the position that shows it in its place. */
  snapOf: number[];
  /** Changes when anything above does. */
  signature: string;
}

/** Positions closer than this are one position. */
const TOLERANCE = 1.5;

/**
 * Reads the layout from the page: offsets, not rectangles, so that a transform
 * around the carousel changes nothing. Returns `null` when it cannot be read,
 * as when the carousel is not shown.
 */
export function measure(
  slides: readonly HTMLElement[],
  viewport: HTMLElement | null,
  orientation: 'horizontal' | 'vertical',
  align: 'start' | 'center' | 'end',
): CarouselLayout | null {
  if (!slides.length) {
    return { items: [], boxes: [], view: 0, offsets: [], snapOf: [], signature: '' };
  }
  const vertical = orientation === 'vertical';
  const view = (vertical ? viewport?.clientHeight : viewport?.clientWidth) ?? 0;
  const items = slides.filter((slide) => (vertical ? slide.offsetHeight : slide.offsetWidth) > 0);
  const content = items[0]?.shadowRoot?.querySelector('.item');
  if (!view || !content) return null;

  const style = getComputedStyle(content);
  const gap = parseFloat(vertical ? style.paddingBlockStart : style.paddingInlineStart) || 0;
  const rtl = !vertical && style.direction === 'rtl';
  const [first] = items;
  const boxes = items.map((item) => {
    let start: number;
    if (vertical) start = item.offsetTop - first.offsetTop;
    else if (rtl) start = first.offsetLeft + first.offsetWidth - (item.offsetLeft + item.offsetWidth);
    else start = item.offsetLeft - first.offsetLeft;
    return { start, size: (vertical ? item.offsetHeight : item.offsetWidth) - gap };
  });

  const last = boxes[boxes.length - 1];
  const max = Math.max(0, last.start + last.size - view);
  const share = align === 'start' ? 0 : align === 'center' ? 0.5 : 1;
  const offsets: number[] = [];
  const snapOf = boxes.map(({ start, size }) => {
    const offset = Math.round(Math.min(max, Math.max(0, start - share * (view - size))));
    const known = offsets.findIndex((each) => Math.abs(each - offset) <= TOLERANCE);
    if (known >= 0) return known;
    offsets.push(offset);
    return offsets.length - 1;
  });

  const signature = `${view} ${rtl} ${offsets} ${snapOf} ${boxes.map((box) => `${box.start}:${box.size}`)}`;
  return { items, boxes, view, offsets, snapOf, signature };
}

export function nearestSnap(layout: CarouselLayout, offset: number): number {
  return layout.offsets.reduce(
    (nearest, each, index) => (Math.abs(each - offset) < Math.abs(layout.offsets[nearest] - offset) ? index : nearest),
    0,
  );
}
