import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  deepActiveElement,
  get,
  holdPointer,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import { paint } from '../../../test/paint.js';
import './index.js';
import type { ScrollArea, ScrollBar, ScrollBarOrientation } from './index.js';

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => `<div style="height: 20px; line-height: 20px">Row ${index + 1}</div>`).join('');

const area = (attributes = '', body = rows(30), style = 'width: 200px; height: 200px') =>
  `<shadcn-scroll-area ${attributes} style="${style}">${body}</shadcn-scroll-area>`;

const wide = '<div style="width: 600px; height: 600px">Wide and tall</div>';
const horizontal = '<shadcn-scroll-bar orientation="horizontal"></shadcn-scroll-bar>';

const root = (page: ParentNode) => get<ScrollArea>(page, 'shadcn-scroll-area');
const viewport = (element: ScrollArea) => part(element, 'viewport');

function bar(element: ScrollArea, orientation: ScrollBarOrientation = 'vertical'): ScrollBar {
  const all = [
    ...element.querySelectorAll<ScrollBar>(':scope > shadcn-scroll-bar'),
    ...element.shadowRoot!.querySelectorAll<ScrollBar>('shadcn-scroll-bar'),
  ];
  const found = all.find((each) => each.orientation === orientation);
  if (!found) throw new Error(`No ${orientation} bar`);
  return found;
}

const thumb = (element: ScrollArea, orientation?: ScrollBarOrientation) => part(bar(element, orientation), 'thumb');
const box = (element: Element) => element.getBoundingClientRect();
const present = (element: ScrollArea, orientation?: ScrollBarOrientation) =>
  box(bar(element, orientation)).width > 0;
const seen = (element: Element) => Number(getComputedStyle(element).opacity);

/** Waits for the area to have measured itself. */
async function ready(element: ScrollArea, check: () => void = () => undefined): Promise<void> {
  await settle();
  await vi.waitFor(() => {
    check();
    expect(element.viewport).not.toBeNull();
  });
}

async function mounted(markup: string): Promise<{ page: HTMLDivElement; element: ScrollArea }> {
  const page = await mount(markup);
  const element = root(page);
  await ready(element);
  return { page, element };
}

/** Drags from the middle of `from` by a distance, with the real pointer. */
async function drag(from: Element, x: number, y: number): Promise<void> {
  const start = box(from);
  const at = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  await movePointer(at.x, at.y);
  await holdPointer(true);
  await movePointer(at.x + x / 2, at.y + y / 2);
  await movePointer(at.x + x, at.y + y);
  await holdPointer(false);
  await settle();
}

/** Puts the pointer away from the area: at rest it is at the page's corner, over it. */
const pointerAway = (element: Element) => movePointer(box(element).right + 100, box(element).bottom + 100);

async function pressAt(x: number, y: number): Promise<void> {
  await movePointer(x, y);
  await holdPointer(true);
  await holdPointer(false);
  await settle();
}

afterEach(() => vi.restoreAllMocks());

describe('shadcn-scroll-area', () => {
  test('draws a bar over the content that takes no room', async () => {
    const { element } = await mounted(area());

    expect(viewport(element).clientWidth).toBe(200);
    expect(present(element)).toBe(true);
    // A third of the content shows, so the thumb is a third of the track.
    expect(box(thumb(element)).height).toBeCloseTo(198 / 3, 0);
    expect(box(bar(element)).right).toBe(box(element).right);
  });

  test('the thumb follows the scroll', async () => {
    const { element } = await mounted(area());
    const top = box(thumb(element)).top;

    element.scrollTop = 400;
    await vi.waitFor(() => expect(box(thumb(element)).bottom).toBeCloseTo(box(element).bottom - 1, 0));
    element.scrollTop = 0;
    await vi.waitFor(() => expect(box(thumb(element)).top).toBeCloseTo(top, 0));
  });

  test('has no bar and no tab stop when nothing scrolls', async () => {
    const { element } = await mounted(`${area('', rows(3))}<button>After</button>`);

    expect(present(element)).toBe(false);
    expect(element.hasAttribute('data-overflow-y')).toBe(false);
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');
  });

  test('Tab reaches the viewport and the keys scroll it', async () => {
    const { element } = await mounted(area());

    await press('{Tab}');
    expect(deepActiveElement()).toBe(viewport(element));
    await press('{PageDown}');
    await vi.waitFor(() => expect(element.scrollTop).toBeGreaterThan(50));
    await press('{End}');
    await vi.waitFor(() => expect(element.scrollTop).toBe(400));
    expect(getComputedStyle(get(element.shadowRoot!, '.ring')).display).toBe('block');
  });

  test('is not a tab stop when something in it can take focus', async () => {
    const { element } = await mounted(`<button>Before</button>${area('', `<a href="#x">Link</a>${rows(30)}`)}`);

    await press('{Tab}');
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('Link');

    // Once the link has gone, the keyboard needs the viewport again.
    element.querySelector('a')!.remove();
    await vi.waitFor(() => expect(viewport(element).getAttribute('tabindex')).toBe('0'));
    element.insertAdjacentHTML('beforeend', '<shadcn-scroll-bar></shadcn-scroll-bar><button>More</button>');
    await vi.waitFor(() => expect(viewport(element).getAttribute('tabindex')).toBe('-1'));
  });

  test.each([
    ['aria-label="Tags"', ''],
    ['aria-labelledby="heading"', '<h2 id="heading">Tags</h2>'],
  ])('%s names it as a region', async (naming, before) => {
    const { page } = await mounted(before + area(naming));
    await vi.waitFor(async () => expect(await accessibleNames(page, 'region')).toEqual(['Tags']));
  });

  test('without a name it is not a landmark', async () => {
    const { element } = await mounted(area());
    expect(viewport(element).hasAttribute('role')).toBe(false);
  });

  test('dragging the thumb scrolls, and selects no text', async () => {
    const { element } = await mounted(area());

    await drag(thumb(element), 0, 66);
    // The thumb has 132px to move in for 400px of content.
    expect(element.scrollTop).toBeGreaterThan(190);
    expect(element.scrollTop).toBeLessThan(210);
    expect(String(getSelection())).toBe('');

    await drag(thumb(element), 0, 500);
    expect(element.scrollTop).toBe(400);
    // Not further: Firefox's automation loses a pointer that leaves the frame.
    await drag(thumb(element), 0, -150);
    expect(element.scrollTop).toBe(0);
  });

  test('a drag goes on when the pointer leaves the bar', async () => {
    const { element } = await mounted(area());
    await drag(thumb(element), -150, 33);
    expect(element.scrollTop).toBeGreaterThan(90);
    await movePointer(10, 10);
    await movePointer(10, 190);
    expect(element.scrollTop).toBeLessThan(110);
  });

  test('pressing the track brings the thumb there', async () => {
    const { element } = await mounted(area());
    const track = box(part(bar(element), 'scrollbar'));

    await pressAt(track.x + track.width / 2, track.bottom - 3);
    expect(element.scrollTop).toBe(400);
    await pressAt(track.x + track.width / 2, track.y + track.height / 2);
    expect(element.scrollTop).toBeGreaterThan(185);
    expect(element.scrollTop).toBeLessThan(215);
  });

  test('a press on a bar keeps focus where it is', async () => {
    const { page, element } = await mounted(`<input aria-label="Name" />${area()}`);
    const input = get<HTMLInputElement>(page, 'input');
    input.focus();

    await drag(thumb(element), 0, 30);
    expect(document.activeElement).toBe(input);
  });

  test('the wheel over a bar scrolls, and leaves the page to scroll at an end', async () => {
    const { element } = await mounted(area());
    const wheel = (deltaY: number, deltaMode = 0) => {
      const event = new WheelEvent('wheel', { deltaY, deltaMode, bubbles: true, composed: true, cancelable: true });
      part(bar(element), 'thumb').dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(wheel(100)).toBe(true);
    expect(element.scrollTop).toBe(100);
    expect(wheel(2, 1)).toBe(true);
    expect(element.scrollTop).toBe(132);
    expect(wheel(1000)).toBe(true);
    expect(wheel(100)).toBe(false);
  });

  test('has both bars and a corner for content that is wide and tall', async () => {
    const { element } = await mounted(area('', `${wide}${horizontal}`));
    const vertical = box(bar(element));
    const across = box(bar(element, 'horizontal'));
    const corner = box(part(element, 'corner'));

    expect(vertical.bottom).toBe(across.top);
    expect(across.right).toBe(vertical.left);
    expect(corner.width).toBe(10);
    expect([corner.right, corner.bottom]).toEqual([box(element).right, box(element).bottom]);

    await drag(thumb(element, 'horizontal'), 150, 0);
    expect(element.scrollLeft).toBe(400);
    expect(element.scrollTop).toBe(0);
  });

  test('a horizontal area scrolls sideways with no vertical bar showing', async () => {
    const strip = `<div style="display: flex; width: max-content">${'<div style="width: 80px; flex: none">Item</div>'.repeat(10)}</div>`;
    const { element } = await mounted(area('', `${strip}${horizontal}`, 'width: 200px'));

    expect(present(element)).toBe(false);
    expect(present(element, 'horizontal')).toBe(true);
    expect(box(part(element, 'corner')).width).toBe(0);
    expect(element.scrollWidth).toBe(800);
  });

  test('text that can wrap still wraps', async () => {
    const { element } = await mounted(area('', `<p>${'word '.repeat(200)}</p>`));
    expect(element.scrollWidth).toBe(200);
  });

  test('a line cut short with an ellipsis stays as wide as the area', async () => {
    const line = `<div class="line" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${'word '.repeat(200)}</div>`;
    const { page, element } = await mounted(area('', line));
    expect(box(get(page, '.line')).width).toBe(200);
    expect(element.scrollWidth).toBe(200);
    expect(element.hasAttribute('data-overflow-x')).toBe(false);
  });

  test('content that is too wide can still be reached without a horizontal bar', async () => {
    const { element } = await mounted(area('', wide));
    expect(element.scrollWidth).toBe(600);
    expect(element.hasAttribute('data-overflow-x')).toBe(true);
  });

  test('with a horizontal bar its content is as wide as its widest line', async () => {
    const line = `<div class="line" style="white-space: nowrap; width: fit-content">${'word '.repeat(200)}</div><div class="rule">Rule</div>`;
    const { page, element } = await mounted(area('', line + horizontal));
    await vi.waitFor(() => expect(box(get(page, '.rule')).width).toBeCloseTo(box(get(page, '.line')).width, 0));
    get(element, 'shadcn-scroll-bar').remove();
    await vi.waitFor(() => expect(box(get(page, '.rule')).width).toBe(200));
  });

  test('takes its height from a max-height too', async () => {
    const short = await mounted(area('', rows(3), 'max-height: 200px'));
    expect(box(short.element).height).toBe(60);

    const long = await mounted(area('', rows(30), 'max-height: 200px'));
    expect(box(long.element).height).toBe(200);
    expect(present(long.element)).toBe(true);
  });

  test('right to left the bars are on the other side and count from the right', async () => {
    const { element } = await mounted(`<div dir="rtl">${area('', `${wide}${horizontal}`)}</div>`);
    const across = () => box(thumb(element, 'horizontal'));
    const track = () => box(part(bar(element, 'horizontal'), 'scrollbar'));

    expect(box(bar(element)).left).toBe(box(element).left);
    expect(box(part(element, 'corner')).left).toBe(box(element).left);
    expect(across().right).toBeCloseTo(track().right - 1, 0);

    await drag(thumb(element, 'horizontal'), -150, 0);
    expect(element.scrollLeft).toBe(-400);
    await vi.waitFor(() => expect(across().left).toBeCloseTo(track().left + 1, 0));

    await pressAt(track().right - 3, track().y + track().height / 2);
    expect(element.scrollLeft).toBe(0);
  });

  test('moves the bars when the direction changes', async () => {
    const { page, element } = await mounted(`<div>${area('', `${wide}${horizontal}`)}</div>`);
    const track = () => box(part(bar(element, 'horizontal'), 'scrollbar'));

    page.firstElementChild!.setAttribute('dir', 'rtl');
    await vi.waitFor(() => expect(box(thumb(element, 'horizontal')).right).toBeCloseTo(track().right - 1, 0));
    expect(box(bar(element)).left).toBe(box(element).left);
  });

  test('type="always" keeps the track when nothing scrolls', async () => {
    const { element } = await mounted(area('type="always"', rows(2)));

    expect(present(element)).toBe(true);
    expect(box(thumb(element)).height).toBe(0);
  });

  test('type="hover" shows the bar while the pointer is over the area', async () => {
    const { element } = await mounted(area('type="hover"'));
    await pointerAway(element);
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));

    await movePointer(box(element).x + 20, box(element).y + 20);
    await vi.waitFor(() => expect(seen(bar(element))).toBe(1));
    await pointerAway(element);
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));
  });

  test.each(['scroll', 'hover'])('type="%s" shows the bar while it scrolls, then hides it', async (type) => {
    const { element } = await mounted(area(`type="${type}" scroll-hide-delay="100000"`));
    await pointerAway(element);
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));

    element.scrollTop = 50;
    await vi.waitFor(() => expect(seen(bar(element))).toBe(1));

    element.scrollHideDelay = 50;
    element.scrollTop = 100;
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));
  });

  test('type="scroll" keeps the bar while it is dragged or under the pointer', async () => {
    const { element } = await mounted(area('type="scroll" scroll-hide-delay="0"'));
    const track = box(part(bar(element), 'scrollbar'));
    await pointerAway(element);
    element.scrollTop = 1;
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));

    await movePointer(box(element).x + 20, box(element).y + 20);
    expect(seen(bar(element))).toBe(0);
    element.scrollTop = 0;
    element.scrollHideDelay = 100000;
    element.scrollTop = 2;
    await vi.waitFor(() => expect(seen(bar(element))).toBe(1));
    element.scrollHideDelay = 0;
    await movePointer(track.x + 5, track.y + 100);
    element.scrollTop = 30;
    await vi.waitFor(() => expect(element.viewport!.scrollTop).toBe(30));
    await settle();
    await settle();
    expect(seen(bar(element))).toBe(1);
    await pointerAway(element);
    await vi.waitFor(() => expect(seen(bar(element))).toBe(0));
  });

  test('updates the bars as content grows, shrinks and is swapped', async () => {
    const { element } = await mounted(area('', rows(3)));
    const shown = (yes: boolean) => vi.waitFor(() => expect(present(element)).toBe(yes));

    element.insertAdjacentHTML('beforeend', rows(30));
    await shown(true);
    element.innerHTML = rows(2);
    await shown(false);
    element.innerHTML = '<div style="height: 1000px"></div>';
    await shown(true);
    await vi.waitFor(() => expect(box(thumb(element)).height).toBeCloseTo(198 / 5, 0));
    // A change of size with no change of the page, as when an image loads.
    (element.firstElementChild as HTMLElement).style.height = '400px';
    await vi.waitFor(() => expect(box(thumb(element)).height).toBeCloseTo(198 / 2, 0));
  });

  test('follows its own size', async () => {
    const { element } = await mounted(area());
    element.style.height = '600px';
    await vi.waitFor(() => expect(present(element)).toBe(false));
  });

  test('works again after being moved', async () => {
    const { page, element } = await mounted(area());
    element.remove();
    await settle();
    page.append(element);
    element.insertAdjacentHTML('beforeend', rows(30));

    await vi.waitFor(() => expect(box(thumb(element)).height).toBeCloseTo(198 / 6, 0));
  });

  test('one inside another scrolls by itself', async () => {
    const inner = area('id="inner"', rows(30), 'width: 150px; height: 100px');
    const { page, element: outer } = await mounted(`<button>Before</button>${area('', `${inner}${rows(30)}`)}`);
    const nested = get<ScrollArea>(page, '#inner');
    await vi.waitFor(() => expect(present(nested)).toBe(true));

    await drag(thumb(nested), 0, 20);
    expect(nested.scrollTop).toBeGreaterThan(0);
    expect(outer.scrollTop).toBe(0);

    // The inner viewport is something to Tab to, so the outer one is not.
    await vi.waitFor(() => expect(viewport(outer).getAttribute('tabindex')).toBe('-1'));
    get(page, 'button').focus();
    await press('{Tab}');
    expect(deepActiveElement()).toBe(viewport(nested));
  });

  test('a script can scroll it through the element', async () => {
    const page = await mount('');
    const element = document.createElement('shadcn-scroll-area');
    element.style.cssText = 'width: 200px; height: 200px';
    element.innerHTML = `${wide}${horizontal}`;
    page.append(element);
    // Before it has drawn anything.
    element.scrollTop = 30;
    await ready(element, () => expect(element.scrollTop).toBe(30));

    element.scrollTo({ top: 100 });
    expect(element.scrollTop).toBe(100);
    element.scrollTo(10, 20);
    expect([element.scrollLeft, element.scrollTop]).toEqual([10, 20]);
    element.scrollBy(5, 5);
    element.scroll({ top: element.scrollTop + 5 });
    expect([element.scrollLeft, element.scrollTop]).toEqual([15, 30]);
    expect([element.scrollWidth, element.scrollHeight]).toEqual([600, 600]);
    expect(element.viewport).toBe(viewport(element));
  });

  test('a page can style the parts, whether the bar is its own or not', async () => {
    const { element } = await mounted(`<style>shadcn-scroll-area::part(thumb), shadcn-scroll-bar::part(thumb) {
      background: rgb(255, 0, 0) }</style>${area('', `${wide}${horizontal}`)}`);

    for (const orientation of ['vertical', 'horizontal'] as const) {
      expect(getComputedStyle(thumb(element, orientation)).backgroundColor).toBe('rgb(255, 0, 0)');
    }
  });

  test('the bars can be reached inside an overflow: hidden parent', async () => {
    const { element } = await mounted(`<div style="overflow: hidden; border-radius: 12px">${area()}</div>`);
    expect(isHittable(thumb(element))).toBe(true);
  });

  test('scroll-fade fades the edges of the viewport', async () => {
    const { element } = await mounted(area('scroll-fade'));
    expect(getComputedStyle(viewport(element)).maskImage).toContain('linear-gradient');
    expect(viewport(element).classList.contains('scroll-fade')).toBe(true);

    element.scrollFade = 'x';
    await settle();
    expect(viewport(element).classList.contains('scroll-fade-x')).toBe(true);

    element.scrollFade = null;
    await settle();
    expect(getComputedStyle(viewport(element)).maskImage).toBe('none');
  });

  test('the fade shows and follows the scroll', async () => {
    const { element } = await mounted(area('scroll-fade', '<div style="height: 600px; background: #000"></div>'));
    const looks = (top: 'solid' | 'faded', bottom: 'solid' | 'faded') =>
      vi.waitFor(
        async () => {
          const shot = await paint(element);
          expect(shot.at(50, 1) > 200, `top ${shot.at(50, 1)}`).toBe(top === 'faded');
          expect(shot.at(50, 198) > 200, `bottom ${shot.at(50, 198)}`).toBe(bottom === 'faded');
        },
        { timeout: 4000 },
      );

    await looks('solid', 'faded');
    element.scrollTop = 200;
    await looks('faded', 'faded');
    element.scrollTop = 400;
    await looks('faded', 'solid');
  });

  test('your own vertical bar takes the place of the one that comes with it', async () => {
    const { element } = await mounted(area('', `${rows(30)}<shadcn-scroll-bar class="mine"></shadcn-scroll-bar>`));

    await vi.waitFor(() => expect(element.shadowRoot!.querySelector('shadcn-scroll-bar')).toBeNull());
    expect(present(element)).toBe(true);
    element.querySelector('.mine')!.remove();
    await vi.waitFor(() => expect(element.shadowRoot!.querySelector('shadcn-scroll-bar')).not.toBeNull());
    await vi.waitFor(() => expect(present(element)).toBe(true));
  });

  test('without scroll-driven animations the edges with nothing beyond stay clear', async () => {
    vi.spyOn(CSS, 'supports').mockReturnValue(false);
    const { element } = await mounted(area('scroll-fade'));
    const clear = (edge: string) => viewport(element).style.getPropertyValue(`--scroll-fade-show-${edge}`) === '0';

    await vi.waitFor(() => expect([clear('t'), clear('b')]).toEqual([true, false]));
    element.scrollTop = 200;
    await vi.waitFor(() => expect([clear('t'), clear('b')]).toEqual([false, false]));
    element.scrollTop = 400;
    await vi.waitFor(() => expect([clear('t'), clear('b')]).toEqual([false, true]));
  });

  test('passes axe in light and dark', async () => {
    const { page } = await mounted(`${area('aria-label="Tags"', `${wide}${horizontal}`)}${area('', rows(30))}`);
    expect(await axeViolations(page)).toEqual([]);
  });
});
