import { describe, expect, test, vi } from 'vitest';
import { cdp, server, userEvent } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import type { OpenChangeDetail } from '../dialog/index.js';
import './index.js';
import type { Drawer, DrawerContent, SnapPointChangeDetail } from './index.js';

const markup = (rootAttributes = '', contentAttributes = '', body = '<p>Set your goal.</p>') => `
  <shadcn-drawer ${rootAttributes}>
    <shadcn-drawer-trigger><shadcn-button>Move goal</shadcn-button></shadcn-drawer-trigger>
    <shadcn-drawer-content ${contentAttributes}>
      <shadcn-drawer-header>
        <shadcn-drawer-title>Daily goal</shadcn-drawer-title>
        <shadcn-drawer-description>Choose a number.</shadcn-drawer-description>
      </shadcn-drawer-header>
      ${body}
      <shadcn-drawer-footer><shadcn-drawer-close><shadcn-button>Done</shadcn-button></shadcn-drawer-close></shadcn-drawer-footer>
    </shadcn-drawer-content>
  </shadcn-drawer>
`;

const root = (page: ParentNode) => get<Drawer>(page, 'shadcn-drawer');
const trigger = (page: ParentNode) => get(page, 'shadcn-drawer-trigger shadcn-button');
const content = (page: ParentNode) => get(page, 'shadcn-drawer-content');
const panel = (page: ParentNode) => part(content(page), 'content');
const native = (page: ParentNode) => get<HTMLDialogElement>(content(page).shadowRoot!, 'dialog');
const overlayOpacity = (page: ParentNode) => Number(getComputedStyle(part(content(page), 'overlay')).opacity);

/** Ends every entrance, exit and transition under the drawer, so that positions can be read. */
async function arrive(element: Element): Promise<void> {
  await settle();
  const dialog = element.shadowRoot!.querySelector('dialog')!;
  dialog.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
  await settle();
}

async function opened(rootAttributes = '', contentAttributes = '', body?: string) {
  const page = await mount(markup(rootAttributes, contentAttributes, body));
  await click(trigger(page));
  await arrive(content(page));
  return page;
}

/** How much of the panel is in the viewport, along the way it is swiped. */
function visible(element: Element, direction = 'down'): number {
  const box = part(element, 'content').getBoundingClientRect();
  return { down: innerHeight - box.top, up: box.bottom, right: innerWidth - box.left, left: box.right }[direction]!;
}

const sizeOf = (element: Element, direction = 'down') => {
  const box = part(element, 'content').getBoundingClientRect();
  return direction === 'down' || direction === 'up' ? box.height : box.width;
};

const unit = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] } as const;
type Direction = keyof typeof unit;

/**
 * When the next touch event says it happened. A swipe's speed is read from these,
 * so it does not depend on how busy the machine is.
 */
let clock = 0;

/** One step of a finger. The other browsers have no way to make a real touch in a test. */
function touch(target: Element, type: 'touchstart' | 'touchmove' | 'touchend', x: number, y: number): Event {
  const event = new Event(type, { bubbles: true, composed: true, cancelable: true });
  const point = { identifier: 1, clientX: x, clientY: y };
  Object.defineProperties(event, {
    touches: { value: type === 'touchend' ? [] : [point] },
    changedTouches: { value: [point] },
    timeStamp: { value: (clock += 8) },
  });
  target.dispatchEvent(event);
  return event;
}

/** A finger on `target`. `to` moves it to points along a direction, measured from where it started. */
function finger(target: Element, direction: Direction = 'down') {
  const box = target.getBoundingClientRect();
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  let at = start;
  let travelled = 0;
  touch(target, 'touchstart', at.x, at.y);
  return {
    /** Returns whether the browser was kept from scrolling. */
    to(distance: number, steps = 4): boolean {
      const [dx, dy] = unit[direction];
      const from = travelled;
      let prevented = false;
      for (let step = 1; step <= steps; step += 1) {
        travelled = from + ((distance - from) * step) / steps;
        at = { x: start.x + dx * travelled, y: start.y + dy * travelled };
        prevented = touch(target, 'touchmove', at.x, at.y).defaultPrevented;
      }
      return prevented;
    },
    /** Holds still long enough that the finger no longer counts as moving. */
    rest(): void {
      clock += 150;
    },
    async lift(): Promise<void> {
      touch(target, 'touchend', at.x, at.y);
      await settle();
    },
  };
}

/** Drags by `distance` and lets go once the finger has stopped. */
async function drag(target: Element, distance: number, direction: Direction = 'down'): Promise<void> {
  const hand = finger(target, direction);
  hand.to(distance);
  hand.rest();
  await hand.lift();
}

/** Drags by `distance` and lets go while still moving. */
async function fling(target: Element, distance: number, direction: Direction = 'down'): Promise<void> {
  const hand = finger(target, direction);
  hand.to(distance);
  await hand.lift();
}

function changes(page: ParentNode): OpenChangeDetail[] {
  const details: OpenChangeDetail[] = [];
  root(page).addEventListener('drawer-open-change', (event) =>
    details.push((event as CustomEvent<OpenChangeDetail>).detail),
  );
  return details;
}

const title = (page: ParentNode) => get(page, 'shadcn-drawer-title');

/** A press outside, Escape, and a close request that no key made, as Android's back gesture does. */
async function tryToDismiss(page: ParentNode): Promise<void> {
  await userEvent.click(native(page), { position: { x: 5, y: 5 } });
  await press('{Escape}');
  native(page).dispatchEvent(new Event('cancel', { cancelable: true }));
  await settle();
}

describe('shadcn-drawer', () => {
  test('is a dialog named by its title and described by its description', async () => {
    const page = await opened();

    const dialog = (await accessibleNodes(page)).find((node) => node.role === 'dialog')!;
    expect(dialog.name).toBe('Daily goal');
    expect(dialog.description).toBe('Choose a number.');
  });

  test('its content still takes the deprecated accessibleLabel', async () => {
    const page = await opened();
    get<DrawerContent>(page, 'shadcn-drawer-content').accessibleLabel = 'Goal for today';
    await settle();

    expect((await accessibleNodes(page)).find((node) => node.role === 'dialog')!.name).toBe('Goal for today');
  });

  test.each([
    ['swipe-direction="down"', '', 'down'],
    ['swipe-direction="up"', '', 'up'],
    ['swipe-direction="left"', '', 'left'],
    ['swipe-direction="right"', '', 'right'],
    ['', 'direction="bottom"', 'down'],
    ['', 'direction="top"', 'up'],
    ['', 'direction="left"', 'left'],
    ['', 'direction="right"', 'right'],
  ])('with %s%s, comes in from that edge with focus inside', async (onRoot, onContent, direction) => {
    // Paused from the outset: a busy machine can finish it before the test looks.
    const paused = '<style>shadcn-drawer-content::part(content) { animation-play-state: paused !important; }</style>';
    const page = await mount(paused + markup(onRoot, onContent));

    await click(trigger(page));

    expect(visible(content(page), direction)).toBeLessThanOrEqual(1);
    await arrive(content(page));
    expect(visible(content(page), direction)).toBeCloseTo(sizeOf(content(page), direction), 0);
    expect(hasFocusWithin(content(page))).toBe(true);
    expect(content(page).dataset.swipeDirection).toBe(direction);
  });

  test('Escape closes it and returns focus to the trigger', async () => {
    const page = await opened();
    const details = changes(page);

    await press('{Escape}');

    expect(details).toEqual([{ open: false, reason: 'escape-key' }]);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
    await vi.waitFor(() => expect(native(page).open).toBe(false));
  });

  test.each([
    ['the drawer', 'dismissible="false"', ''],
    ['its content', '', 'dismissible="false"'],
  ])('with dismissible="false" on %s, only closing from inside closes it', async (_, onRoot, onContent) => {
    const page = await opened(onRoot, onContent);

    await tryToDismiss(page);
    await fling(title(page), sizeOf(content(page)));
    await drag(title(page), sizeOf(content(page)));
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(native(page).open).toBe(true);
    expect(visible(content(page))).toBeCloseTo(sizeOf(content(page)), 0);
    await click(get(page, 'shadcn-drawer-close shadcn-button'));
    expect(root(page).open).toBe(false);
  });

  test.each(['down', 'up', 'left', 'right'] as const)(
    'a swipe %s closes it past half of it, and not before',
    async (direction) => {
      const page = await opened(`swipe-direction="${direction}"`);
      const details = changes(page);
      const size = sizeOf(content(page), direction);

      await drag(title(page), size * 0.4, direction);
      await arrive(content(page));
      expect(root(page).open).toBe(true);
      expect(visible(content(page), direction)).toBeCloseTo(size, 0);

      await drag(title(page), size * 0.6, direction);

      expect(details).toEqual([{ open: false, reason: 'swipe' }]);
      await vi.waitFor(() => expect(native(page).open).toBe(false));
    },
  );

  test('a short fast swipe closes it', async () => {
    const page = await opened();

    await fling(title(page), 40);

    expect(root(page).open).toBe(false);
  });

  test('a swipe away from the edge does not close it', async () => {
    const page = await opened();

    await fling(title(page), -200);
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(visible(content(page))).toBeCloseTo(sizeOf(content(page)), 0);
  });

  test('flicked back before the finger lifts, it stays', async () => {
    const page = await opened();
    const size = sizeOf(content(page));
    const hand = finger(title(page));

    hand.to(size * 0.9);
    hand.rest();
    hand.to(size * 0.6, 2);
    await hand.lift();

    expect(root(page).open).toBe(true);
  });

  test('follows the finger, fading the overlay, and gives way less past the open position', async () => {
    const page = await opened();
    const size = sizeOf(content(page));
    const hand = finger(title(page));

    expect(hand.to(size / 4)).toBe(true);
    expect(visible(content(page))).toBeCloseTo(size * 0.75, 0);
    expect(overlayOpacity(page)).toBeCloseTo(0.75, 2);

    hand.to(-100);
    expect(visible(content(page)) - size).toBeGreaterThan(5);
    expect(visible(content(page)) - size).toBeLessThan(30);

    hand.to(0);
    await hand.lift();
  });

  test('a swipe across it is left to the content', async () => {
    const page = await opened();
    const hand = finger(title(page), 'right');

    expect(hand.to(100)).toBe(false);
    await hand.lift();

    expect(root(page).open).toBe(true);
  });

  test('a finger that wavers sideways as it sets off still swipes', async () => {
    const page = await opened();
    const target = title(page);
    const box = target.getBoundingClientRect();
    touch(target, 'touchstart', box.x + 10, box.y);
    touch(target, 'touchmove', box.x + 12, box.y);
    touch(target, 'touchmove', box.x + 14, box.y + 200);
    touch(target, 'touchend', box.x + 14, box.y + 200);
    await settle();

    expect(root(page).open).toBe(false);
  });

  test.each([
    ['right', 'pan-y', false],
    ['right', 'none', false],
    ['right', 'pan-x', true],
    ['down', 'pan-y', true],
  ] as const)('a drawer swiped %s, started on touch-action: %s, takes the swipe: %s', async (direction, action, taken) => {
    const page = await opened(
      `swipe-direction="${direction}"`,
      '',
      `<div style="touch-action: ${action}"><p data-own>Drag me</p></div>`,
    );
    const hand = finger(get(page, '[data-own]'), direction);

    expect(hand.to(sizeOf(content(page), direction) * 0.8)).toBe(taken);
    await hand.lift();

    expect(root(page).open).toBe(!taken);
  });

  test('a sideways drawer leaves a right-to-left scroller to scroll before it closes', async () => {
    const page = await opened(
      'swipe-direction="right"',
      'dir="rtl"',
      '<div data-row style="overflow-x: auto; width: 200px"><div style="width: 600px">Cells</div></div>',
    );
    const row = get(page, '[data-row]');
    const size = sizeOf(content(page), 'right');

    // Scrolled to its left end: a finger moving right has nothing more to bring in.
    row.scrollLeft = -400;
    let hand = finger(row, 'right');
    expect(hand.to(size * 0.8)).toBe(true);
    hand.to(0);
    hand.rest();
    await hand.lift();

    // At its start, on the right, the same movement scrolls it on.
    row.scrollLeft = 0;
    hand = finger(row, 'right');
    expect(hand.to(size * 0.8)).toBe(false);
    await hand.lift();
    expect(root(page).open).toBe(true);
  });

  test('is whole when written inside a box that clips', async () => {
    const page = await mount(`<div style="width: 80px; height: 40px; overflow: hidden">${markup()}</div>`);
    await click(trigger(page));
    await arrive(content(page));

    expect(isHittable(get(page, 'shadcn-drawer-close shadcn-button'))).toBe(true);
  });

  test('the direction of 0.2.1 can still be read and set', async () => {
    const page = await opened('swipe-direction="left"');
    const element = content(page) as DrawerContent;
    expect(element.direction).toBe('left');

    element.direction = 'top';
    await arrive(element);

    expect(element.dataset.swipeDirection).toBe('up');
    expect(panel(page).getBoundingClientRect().top).toBe(0);
  });

  test('cancelling the close keeps it open and puts it back', async () => {
    const page = await opened();
    root(page).addEventListener('drawer-open-change', (event) => event.preventDefault());

    await drag(title(page), sizeOf(content(page)) * 0.8);
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(visible(content(page))).toBeCloseTo(sizeOf(content(page)), 0);
    expect(overlayOpacity(page)).toBe(1);
  });

  test('a second finger ends the swipe', async () => {
    const page = await opened();
    const hand = finger(title(page));
    hand.to(sizeOf(content(page)) * 0.8);

    const second = new Event('touchstart', { bubbles: true, composed: true });
    Object.defineProperty(second, 'touches', { value: [{}, {}] });
    title(page).dispatchEvent(second);
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(visible(content(page))).toBeCloseTo(sizeOf(content(page)), 0);
  });

  test('scrolling content scrolls first, and the drawer moves only from the end of it', async () => {
    const page = await opened(
      '',
      '',
      '<div data-list style="height: 200px; overflow-y: auto"><p data-row style="height: 600px">Rows</p></div>',
    );
    const list = get(page, '[data-list]');
    const size = sizeOf(content(page));

    list.scrollTop = 100;
    let hand = finger(get(page, '[data-row]'));
    expect(hand.to(size)).toBe(false);
    await hand.lift();
    expect(root(page).open).toBe(true);

    list.scrollTop = 0;
    hand = finger(get(page, '[data-row]'), 'up');
    expect(hand.to(size)).toBe(false);
    await hand.lift();
    expect(visible(content(page))).toBeCloseTo(size, 0);

    hand = finger(get(page, '[data-row]'));
    expect(hand.to(size * 0.8)).toBe(true);
    await hand.lift();
    expect(root(page).open).toBe(false);
  });

  test.each([
    ['a text field', '<input data-own aria-label="Goal" />'],
    ['a textarea', '<textarea data-own aria-label="Notes"></textarea>'],
    ['a slider', '<div data-own role="slider" aria-label="Goal" aria-valuenow="1" tabindex="0">1</div>'],
    ['data-swipe-ignore', '<div data-swipe-ignore><p data-own>Draw here</p></div>'],
  ])('a swipe starting on %s is left to it', async (_, body) => {
    const page = await opened('', '', body);
    const hand = finger(get(page, '[data-own]'));

    expect(hand.to(sizeOf(content(page)))).toBe(false);
    await hand.lift();

    expect(root(page).open).toBe(true);
  });

  test('a swipe that starts on a control does not press it, and a key still does', async () => {
    const page = await opened('', '', '<button data-own>Add</button>');
    const button = get(page, '[data-own]');
    const clicked = vi.fn();
    button.addEventListener('click', clicked);

    await drag(button, 30);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail: 1 }));
    expect(clicked).not.toHaveBeenCalled();

    button.focus();
    await press('{Enter}');
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  test('a mouse drags it by its handle', async () => {
    const page = await opened('show-swipe-handle');
    const handle = part(content(page), 'swipe-handle');
    const details = changes(page);

    await userEvent.dragAndDrop(handle, native(page), {
      targetPosition: { x: innerWidth / 2, y: innerHeight - 2 },
    });
    await settle();

    expect(details).toEqual([{ open: false, reason: 'swipe' }]);
  });

  test('a mouse on the content leaves the drawer where it is, to select text', async () => {
    const page = await opened();
    const size = sizeOf(content(page));

    await userEvent.dragAndDrop(title(page), native(page), {
      targetPosition: { x: innerWidth / 2, y: innerHeight - 2 },
    });
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(visible(content(page))).toBeCloseTo(size, 0);
  });

  test('the handle is off unless asked for, and then says nothing', async () => {
    const page = await opened();
    expect(content(page).shadowRoot!.querySelector('[part="swipe-handle"]')).toBeNull();

    root(page).showSwipeHandle = true;
    await settle();

    const handle = part(content(page), 'swipe-handle');
    expect(handle.getAttribute('aria-hidden')).toBe('true');
    expect(handle.getBoundingClientRect().bottom).toBeLessThanOrEqual(title(page).getBoundingClientRect().top + 16);
  });

  test('centres its header on a narrow screen, and not in a drawer at the side', async () => {
    const align = async (direction: string) => {
      const page = await opened(`swipe-direction="${direction}"`);
      const header = get(page, 'shadcn-drawer-header');
      const value = getComputedStyle(get(header.shadowRoot!, 'div')).textAlign;
      root(page).open = false;
      await settle();
      page.remove();
      return value;
    };

    expect(await align('down')).toBe('center');
    expect(await align('left')).toBe('start');
  });
});

const handle = (page: ParentNode) => part<HTMLButtonElement>(content(page), 'swipe-handle');

function snaps(page: ParentNode): SnapPointChangeDetail[] {
  const details: SnapPointChangeDetail[] = [];
  root(page).addEventListener('drawer-snap-point-change', (event) =>
    details.push((event as CustomEvent<SnapPointChangeDetail>).detail),
  );
  return details;
}

/** How much shows once it has stopped moving. */
async function restingAt(page: ParentNode): Promise<number> {
  await arrive(content(page));
  return Math.round(visible(content(page)));
}

describe('shadcn-drawer with snap points', () => {
  const two = 'snap-points="200px 400px"';

  test('opens at the first one and keeps the page dimmed there', async () => {
    const page = await opened(two);

    expect(await restingAt(page)).toBe(200);
    expect(root(page).snapPoint).toBe('200px');
    expect(overlayOpacity(page)).toBeGreaterThanOrEqual(0.5);
    expect(overlayOpacity(page)).toBeLessThan(1);
  });

  test('takes fractions of the viewport, pixels and rem, no taller than the drawer can be', async () => {
    const page = await opened('snap-points="0.5 20rem 1"');
    expect(await restingAt(page)).toBe(Math.round(innerHeight / 2));

    root(page).snapPoint = '20rem';
    expect(await restingAt(page)).toBe(320);

    root(page).snapPoint = 1;
    expect(await restingAt(page)).toBe(innerHeight - 96);
  });

  test('a swipe moves between them, with an event before each change', async () => {
    const page = await opened(two);
    const details = snaps(page);

    await drag(title(page), -150);
    expect(await restingAt(page)).toBe(400);
    expect(root(page).snapPoint).toBe('400px');

    await drag(title(page), 150);
    expect(await restingAt(page)).toBe(200);
    expect(details).toEqual([
      { snapPoint: '400px', reason: 'swipe' },
      { snapPoint: '200px', reason: 'swipe' },
    ]);
  });

  test('cancelling the event keeps it where it was, and a script fires none', async () => {
    const page = await opened(two);
    const details = snaps(page);

    root(page).snapPoint = '400px';
    expect(await restingAt(page)).toBe(400);
    expect(details).toEqual([]);

    root(page).addEventListener('drawer-snap-point-change', (event) => event.preventDefault());
    await drag(title(page), 150);
    expect(await restingAt(page)).toBe(400);
    expect(details).toHaveLength(1);
  });

  test('a swipe down past the smallest closes it, and it opens at the first again', async () => {
    const page = await opened(two);
    await drag(title(page), -200);
    await arrive(content(page));

    await drag(title(page), 350);
    expect(root(page).open).toBe(false);
    await vi.waitFor(() => expect(native(page).open).toBe(false));

    await click(trigger(page));
    expect(await restingAt(page)).toBe(200);
  });

  test('that cannot be dismissed stays at the smallest', async () => {
    const page = await opened(`${two} dismissible="false"`);

    await fling(title(page), 190);

    expect(root(page).open).toBe(true);
    expect(await restingAt(page)).toBe(200);
  });

  test.each([
    ['passes over one', '', 500],
    ['with snap-to-sequential-points, goes by how far it was dragged', 'snap-to-sequential-points', 300],
  ])('a fast swipe %s', async (_, attribute, expected) => {
    const page = await opened(`snap-points="100px 300px 500px" ${attribute}`);

    await fling(title(page), -150);

    expect(await restingAt(page)).toBe(expected);
  });

  test('a short fast swipe goes to the next one even in sequence', async () => {
    const page = await opened('snap-points="100px 300px 500px" snap-to-sequential-points');

    await fling(title(page), -30);

    expect(await restingAt(page)).toBe(300);
  });

  test('the handle is a button that goes through them', async () => {
    const page = await opened(two);
    const details = snaps(page);

    expect(await accessibleNames(content(page), 'button')).toContain('Resize drawer');
    expect(hasFocusWithin(handle(page))).toBe(false);

    await click(handle(page));
    expect(await restingAt(page)).toBe(400);
    await click(handle(page));
    expect(await restingAt(page)).toBe(200);
    expect(details.map((detail) => detail.reason)).toEqual(['handle-press', 'handle-press']);

    handle(page).focus();
    await press('{ArrowUp}');
    expect(await restingAt(page)).toBe(400);
    await press('{ArrowUp}');
    expect(await restingAt(page)).toBe(400);
    await press('{ArrowDown}');
    expect(await restingAt(page)).toBe(200);
    await press('{Enter}');
    expect(await restingAt(page)).toBe(400);
  });

  test('the handle takes its name from handle-label', async () => {
    const page = await opened(two, 'handle-label="Hauteur"');

    expect(handle(page).getAttribute('aria-label')).toBe('Hauteur');
  });

  test('content scrolls only once the drawer is at its largest', async () => {
    const page = await opened(two, '', '<div data-list style="height: 100px; overflow-y: auto"><p data-row style="height: 600px">Rows</p></div>');

    let hand = finger(get(page, '[data-row]'));
    expect(hand.to(-200)).toBe(true);
    hand.rest();
    await hand.lift();
    expect(await restingAt(page)).toBe(400);

    hand = finger(get(page, '[data-row]'));
    expect(hand.to(-100)).toBe(false);
    await hand.lift();
  });

  test('opens without growing to focus a hidden control, and grows when Tab reaches it', async () => {
    const page = await opened(two);
    const details = snaps(page);

    expect(await restingAt(page)).toBe(200);
    expect(document.activeElement).toBe(content(page));
    expect(hasFocusWithin(get(page, 'shadcn-drawer-close'))).toBe(false);

    await press('{Tab}');
    expect(content(page).shadowRoot!.activeElement).toBe(handle(page));
    expect(details).toEqual([]);
    await press('{Tab}');

    expect(hasFocusWithin(get(page, 'shadcn-drawer-close shadcn-button'))).toBe(true);
    expect(details).toEqual([{ snapPoint: '400px', reason: 'focus' }]);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await opened(two);

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('nested shadcn-drawer', () => {
  const inner = `
    <shadcn-drawer data-inner>
      <shadcn-drawer-trigger><shadcn-button>More</shadcn-button></shadcn-drawer-trigger>
      <shadcn-drawer-content>
        <shadcn-drawer-header><shadcn-drawer-title>Inner</shadcn-drawer-title></shadcn-drawer-header>
        <div style="height: 100px"></div>
      </shadcn-drawer-content>
    </shadcn-drawer>
  `;
  const front = (page: ParentNode) => get(page, '[data-inner] shadcn-drawer-content');
  const box = (element: Element) => part(element, 'content').getBoundingClientRect();
  const body = (element: Element) => part(element, 'body');

  async function both() {
    const page = await opened('', '', `<div style="height: 200px"></div>${inner}`);
    await click(get(page, '[data-inner] shadcn-button'));
    await arrive(front(page));
    await arrive(content(page));
    return page;
  }

  test('the one behind shrinks, shows its edge above the one in front, and hides what is in it', async () => {
    const page = await opened('', '', `<div style="height: 200px"></div>${inner}`);
    const width = box(content(page)).width;

    await click(get(page, '[data-inner] shadcn-button'));
    await arrive(front(page));
    await arrive(content(page));

    expect(box(content(page)).width).toBeCloseTo(width * 0.95, 0);
    expect(box(front(page)).top - box(content(page)).top).toBeCloseTo(16, 0);
    expect(getComputedStyle(body(content(page))).opacity).toBe('0');
    expect(front(page).shadowRoot!.querySelector('.overlay')).toBeNull();
  });

  test('comes back as the one in front is swiped away', async () => {
    const page = await both();
    const behind = box(content(page)).width;
    const size = sizeOf(front(page));
    const hand = finger(get(front(page), 'shadcn-drawer-title'));

    hand.to(size / 2);

    expect(box(content(page)).width).toBeCloseTo((behind / 0.95) * 0.975, 0);
    await arrive(content(page));
    expect(getComputedStyle(body(content(page))).opacity).toBe('1');

    hand.to(size);
    await hand.lift();
    await arrive(content(page));

    expect(root(page).open).toBe(true);
    expect(box(content(page)).width).toBeCloseTo(behind / 0.95, 0);
    expect(getComputedStyle(body(content(page))).opacity).toBe('1');
  });

  test('Escape closes only the one in front', async () => {
    const page = await both();

    await press('{Escape}');
    await arrive(content(page));

    expect(get<Drawer>(page, '[data-inner]').open).toBe(false);
    expect(root(page).open).toBe(true);
    expect(part(content(page), 'content').hasAttribute('data-nested')).toBe(false);
    await vi.waitFor(() => expect(hasFocusWithin(get(page, '[data-inner] shadcn-button'))).toBe(true));
  });
});

describe('shadcn-drawer with modal="false"', () => {
  const withPage = async (rootAttributes = '') => {
    const page = await mount(`<button data-page>Page action</button>${markup(`modal="false" ${rootAttributes}`)}`);
    await click(trigger(page));
    await arrive(content(page));
    return page;
  };
  const pageButton = (page: ParentNode) => get<HTMLButtonElement>(page, '[data-page]');

  test('has no overlay and leaves the page usable', async () => {
    const page = await withPage('disable-pointer-dismissal');
    const clicked = vi.fn();
    pageButton(page).addEventListener('click', clicked);

    expect(content(page).shadowRoot!.querySelector('.overlay')).toBeNull();
    expect(native(page).getAttribute('aria-modal')).toBe('false');
    expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
    expect(isHittable(pageButton(page))).toBe(true);
    expect(visible(content(page))).toBeCloseTo(sizeOf(content(page)), 0);
    await click(pageButton(page));

    expect(clicked).toHaveBeenCalledTimes(1);
    expect(root(page).open).toBe(true);
  });

  test('a press on the page closes it unless disable-pointer-dismissal is set', async () => {
    const page = await withPage();
    const details = changes(page);

    await click(pageButton(page));

    expect(details).toEqual([{ open: false, reason: 'outside-press' }]);
  });

  test('Escape and a swipe close it, and focus goes back', async () => {
    const page = await withPage();

    await press('{Escape}');
    expect(root(page).open).toBe(false);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));

    await click(trigger(page));
    await arrive(content(page));
    await fling(title(page), 100);
    expect(root(page).open).toBe(false);
  });

  test('can be modal the next time it opens', async () => {
    const page = await withPage();
    root(page).open = false;
    await arrive(content(page));

    root(page).modal = true;
    await click(trigger(page));

    expect(native(page).open).toBe(true);
    expect(part(content(page), 'overlay')).toBeTruthy();
  });
});

/** A finger on the real touch screen, which only Chromium can be given. */
async function realSwipe(element: Element, distance: number): Promise<void> {
  const box = element.getBoundingClientRect();
  const frame = window.frameElement!.getBoundingClientRect();
  const scale = frame.width / innerWidth;
  const point = (step: number) => ({
    x: frame.x + (box.x + box.width / 2) * scale,
    y: frame.y + (box.y + box.height / 2 + (distance * step) / 10) * scale,
  });
  const session = cdp() as unknown as { send(method: string, params: object): Promise<void> };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let step = 1; step <= 10; step += 1) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(step)] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await settle();
}

describe.skipIf(server.browser !== 'chromium')('shadcn-drawer under a real finger', () => {
  test('closes on a swipe down', async () => {
    const page = await opened();
    const details = changes(page);

    await realSwipe(title(page), sizeOf(content(page)) * 0.8);

    await vi.waitFor(() => expect(details).toEqual([{ open: false, reason: 'swipe' }]));
  });

  test('lets scrolled content scroll, and stays', async () => {
    const page = await opened(
      '',
      '',
      '<div data-list style="height: 200px; overflow-y: auto"><p data-row style="height: 600px; margin: 0">Rows</p></div>',
    );
    const list = get(page, '[data-list]');

    await realSwipe(list, -120);
    await vi.waitFor(() => expect(list.scrollTop).toBeGreaterThan(0));

    const before = list.scrollTop;
    await realSwipe(list, 80);
    await vi.waitFor(() => expect(list.scrollTop).toBeLessThan(before));
    expect(root(page).open).toBe(true);
    expect(await restingAt(page)).toBe(Math.round(sizeOf(content(page))));
  });
});
