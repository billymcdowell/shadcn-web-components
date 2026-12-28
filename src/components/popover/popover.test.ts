import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../input/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { OpenChangeDetail, Popover, PopoverContent } from './index.js';

const popover = (content = '<input aria-label="Width" />', attributes = '', contentAttributes = '') => `
  <shadcn-popover ${attributes}>
    <shadcn-popover-trigger><shadcn-button>Settings</shadcn-button></shadcn-popover-trigger>
    <shadcn-popover-content ${contentAttributes}>${content}</shadcn-popover-content>
  </shadcn-popover>
`;

const around = (markup: string) => `
  <div style="display: flex; justify-content: center; padding: 200px 0">
    <button id="before">Before</button>${markup}<button id="after">After</button>
  </div>
`;

const trigger = (page: ParentNode) => get(page, 'shadcn-popover-trigger shadcn-button');
const content = (page: ParentNode) => get<PopoverContent>(page, 'shadcn-popover-content');
const panel = (page: ParentNode) => part(content(page), 'content');
const isShown = (page: ParentNode) => panel(page).matches(':popover-open');

/** Waits until the panel is placed and has stopped moving. */
async function arrived(page: ParentNode): Promise<HTMLElement> {
  const surface = panel(page);
  await vi.waitFor(() => {
    expect(surface.matches(':popover-open')).toBe(true);
    expect(surface.hasAttribute('data-positioned')).toBe(true);
    expect(surface.getAnimations()).toHaveLength(0);
  });
  return surface;
}

async function open(page: ParentNode): Promise<HTMLElement> {
  await click(trigger(page));
  return arrived(page);
}

describe('shadcn-popover', () => {
  test('closing it from inside returns focus to the button that opened it', async () => {
    const page = await mount(`
      <shadcn-popover>
        <shadcn-popover-trigger><shadcn-button>Settings</shadcn-button></shadcn-popover-trigger>
        <shadcn-popover-content><input aria-label="Width" /></shadcn-popover-content>
      </shadcn-popover>
    `);
    const popover = get<Popover>(page, 'shadcn-popover');
    const input = get(page, 'input');

    await press('{Tab}');
    await press('{Enter}');
    expect(popover.open).toBe(true);
    await vi.waitFor(() => expect(input.checkVisibility()).toBe(true));
    input.focus();
    await press('{Escape}');
    await settle();
    expect(popover.open).toBe(false);

    expect(hasFocusWithin(get(page, 'shadcn-popover-trigger shadcn-button'))).toBe(true);
  });

  test('is a dialog named by its title and described by its description', async () => {
    const page = await mount(
      popover(`
        <shadcn-popover-header>
          <shadcn-popover-title>Dimensions</shadcn-popover-title>
          <shadcn-popover-description>Set the size.</shadcn-popover-description>
        </shadcn-popover-header>
      `),
    );

    await open(page);

    const [dialog] = (await accessibleNodes(page)).filter((node) => node.role === 'dialog');
    expect(dialog).toMatchObject({ name: 'Dimensions', description: 'Set the size.' });
  });

  test('without a title it is named by its trigger, and aria-label wins', async () => {
    const page = await mount(popover());
    await open(page);
    expect(await accessibleNames(page, 'dialog')).toEqual(['Settings']);

    content(page).setAttribute('aria-label', 'Size');
    await settle();

    expect(await accessibleNames(page, 'dialog')).toEqual(['Size']);
  });

  test('moves focus in when it opens', async () => {
    const page = await mount(popover('<shadcn-input aria-label="Width"></shadcn-input>'));

    await open(page);

    await vi.waitFor(() => expect(deepActiveElement()).toBe(part(get(page, 'shadcn-input'), 'input')));
  });

  test('can be used from the keyboard from trigger to close', async () => {
    const page = await mount(around(popover('<input aria-label="Width" /><input aria-label="Height" />')));
    await press('{Tab}{Tab}');

    await press('{Enter}');
    await vi.waitFor(() => expect(deepActiveElement()).toBe(get(page, '[aria-label="Width"]')));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '[aria-label="Height"]'));
    await press('{Escape}');

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    await press(' ');
    expect(get<Popover>(page, 'shadcn-popover').open).toBe(true);
  });

  test('Tab can leave it, which closes it without pulling focus back', async () => {
    const page = await mount(around(popover()));
    await open(page);

    await press('{Tab}');

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(false);
    expect(deepActiveElement()).toBe(get(page, '#after'));
  });

  test('stays open with focus on the trigger, and closes when focus goes on past it', async () => {
    const page = await mount(around(popover()));
    const host = get<Popover>(page, 'shadcn-popover');
    await open(page);

    await press('{Shift>}{Tab}{/Shift}');
    expect(hasFocusWithin(trigger(page))).toBe(true);
    expect(host.open).toBe(true);
    await press('{Shift>}{Tab}{/Shift}');

    expect(host.open).toBe(false);
    expect(deepActiveElement()).toBe(get(page, '#before'));
  });

  test('pressing the trigger again closes it', async () => {
    const page = await mount(around(popover()));
    await open(page);

    await click(trigger(page));

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(false);
    await vi.waitFor(() => expect(isShown(page)).toBe(false));
    expect(hasFocusWithin(trigger(page))).toBe(true);
  });

  test('a press on another control closes it and leaves focus there', async () => {
    const page = await mount(around(popover()));
    await open(page);

    await click(get(page, '#after'));

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(false);
    // WebKit does not focus a button on click; it must not go to the trigger either.
    expect(hasFocusWithin(trigger(page))).toBe(false);
  });

  test('a press on the page closes it', async () => {
    const page = await mount(around(popover()));
    await open(page);

    await userEvent.click(document.body, { position: { x: 5, y: 5 } });
    await settle();

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(false);
  });

  test('a drag that starts inside and ends outside does not close it', async () => {
    const page = await mount(around(popover('<p>Some text that can be selected.</p>')));
    await open(page);

    await userEvent.dragAndDrop(get(page, 'p'), get(page, '#before'));
    await settle();

    expect(get<Popover>(page, 'shadcn-popover').open).toBe(true);
  });

  test('says why before each change, and preventDefault keeps the state', async () => {
    const page = await mount(around(popover()));
    const host = get<Popover>(page, 'shadcn-popover');
    const seen: OpenChangeDetail[] = [];
    let refuse = false;
    page.addEventListener('popover-open-change', (event) => {
      seen.push((event as CustomEvent<OpenChangeDetail>).detail);
      if (refuse) event.preventDefault();
    });
    const closes = vi.fn();
    const bubbled = vi.fn();
    host.addEventListener('close', closes);
    page.addEventListener('close', bubbled);

    await open(page);
    await press('{Escape}');
    await open(page);
    await press('{Tab}');
    await open(page);
    await click(get(page, '#after'));
    await open(page);

    expect(seen.map((detail) => detail.reason)).toEqual([
      'trigger-press',
      'escape-key',
      'trigger-press',
      'focus-out',
      'trigger-press',
      'outside-press',
      'trigger-press',
    ]);
    expect(closes).toHaveBeenCalledTimes(3);
    expect(bubbled).not.toHaveBeenCalled();

    refuse = true;
    await press('{Escape}');
    await click(get(page, '#after'));
    await click(trigger(page));
    expect(host.open).toBe(true);
    expect(isShown(page)).toBe(true);
  });

  test('is silent when a script opens or closes it, and returns focus it held', async () => {
    const page = await mount(around(popover()));
    const host = get<Popover>(page, 'shadcn-popover');
    const seen = vi.fn();
    host.addEventListener('popover-open-change', seen);
    host.addEventListener('close', seen);

    host.open = true;
    await arrived(page);
    expect(hasFocusWithin(content(page))).toBe(true);
    host.open = false;
    await settle();

    expect(seen).not.toHaveBeenCalled();
    expect(hasFocusWithin(trigger(page))).toBe(true);
  });

  test('opened by a script, returns focus to what had it', async () => {
    const page = await mount(around(popover()));
    const before = get(page, '#before');
    before.focus();
    get<Popover>(page, 'shadcn-popover').open = true;
    await arrived(page);

    await press('{Escape}');

    expect(deepActiveElement()).toBe(before);
  });

  test('text alone makes the trigger the button', async () => {
    const page = await mount(popover().replace('<shadcn-button>Settings</shadcn-button>', 'Settings'));
    const element = get(page, 'shadcn-popover-trigger');

    await press('{Tab}');
    expect(deepActiveElement()).toBe(element);
    await press('{Enter}');
    expect(get<Popover>(page, 'shadcn-popover').open).toBe(true);
    await press('{Escape}');

    expect(deepActiveElement()).toBe(element);
    expect(await accessibleNames(page, 'button')).toEqual(['Settings']);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await mount(
      popover(`
        <shadcn-popover-header>
          <shadcn-popover-title>Dimensions</shadcn-popover-title>
          <shadcn-popover-description>Set the size.</shadcn-popover-description>
        </shadcn-popover-header>
        <shadcn-input aria-label="Width"></shadcn-input>
      `),
    );
    await open(page);

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('popover position', () => {
  /** Narrow enough to have room on every side of the test frame. */
  const narrow = '<style>shadcn-popover-content::part(content) { width: 80px }</style>';
  const box = (element: Element) => element.getBoundingClientRect();
  const controls = (page: ParentNode) => box(trigger(page));
  const placed = (page: ParentNode) => [panel(page).getAttribute('data-side'), panel(page).getAttribute('data-align')];

  test('opens below, centred, 4px away', async () => {
    const page = await mount(around(popover()));

    const surface = await open(page);

    const [button, floating] = [controls(page), box(surface)];
    expect(floating.top - button.bottom).toBeCloseTo(4, 0);
    expect(floating.x + floating.width / 2).toBeCloseTo(button.x + button.width / 2, 0);
    expect(placed(page)).toEqual(['bottom', 'center']);
    expect(content(page).dataset.side).toBe('bottom');
  });

  test.each([
    ['side="top"', (b: DOMRect, f: DOMRect) => b.top - f.bottom],
    ['side="left"', (b: DOMRect, f: DOMRect) => b.left - f.right],
    ['side="right"', (b: DOMRect, f: DOMRect) => f.left - b.right],
  ])('takes %s and side-offset', async (attributes, gap) => {
    const page = await mount(narrow + around(popover('x', '', `${attributes} side-offset="12"`)));

    const surface = await open(page);

    expect(gap(controls(page), box(surface))).toBeCloseTo(12, 0);
    expect(placed(page)[0]).toBe(attributes.split('"')[1]);
  });

  test.each([
    ['ltr', 'start', 'left'],
    ['ltr', 'end', 'right'],
    ['rtl', 'start', 'right'],
    ['rtl', 'end', 'left'],
  ] as const)('in %s, align="%s" lines up the %s edges', async (dir, align, edge) => {
    const page = await mount(`${narrow}<div dir="${dir}">${around(popover('x', '', `align="${align}"`))}</div>`);

    const surface = await open(page);

    expect(box(surface)[edge]).toBeCloseTo(controls(page)[edge], 0);
    expect(placed(page)).toEqual(['bottom', align]);
  });

  test('align-offset shifts it along the side', async () => {
    const page = await mount(narrow + around(popover('x', '', 'align="start" align-offset="10"')));

    const surface = await open(page);

    expect(box(surface).left - controls(page).left).toBeCloseTo(10, 0);
  });

  test('flips to the other side at the edge of the viewport', async () => {
    const page = await mount(
      `<div style="position: fixed; bottom: 0; left: 200px">${popover('<div style="height: 120px">Tall</div>')}</div>`,
    );

    const surface = await open(page);

    expect(placed(page)[0]).toBe('top');
    expect(box(surface).bottom).toBeLessThanOrEqual(controls(page).top);
  });

  test('keeps inside the viewport and limits its size to it', async () => {
    const page = await mount(
      `<div style="padding-block-start: 100px">${popover('<div style="height: 2000px">Very tall</div>')}</div>`,
    );

    const surface = await open(page);

    const floating = box(surface);
    expect(floating.left).toBeGreaterThanOrEqual(5);
    expect(floating.top).toBeGreaterThanOrEqual(0);
    expect(floating.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(surface.scrollHeight).toBeGreaterThan(surface.clientHeight);
  });

  test('gives its content the anchor and available sizes', async () => {
    const page = await mount(around(popover('<div id="same" style="width: var(--anchor-width)">x</div>')));

    const surface = await open(page);

    const style = getComputedStyle(surface);
    expect(box(get(page, '#same')).width).toBeCloseTo(controls(page).width, 0);
    expect(parseFloat(style.getPropertyValue('--anchor-height'))).toBeCloseTo(controls(page).height, 0);
    expect(parseFloat(style.getPropertyValue('--available-height'))).toBeGreaterThan(0);
    expect(parseFloat(style.getPropertyValue('--available-width'))).toBeGreaterThan(0);
    expect(style.getPropertyValue('--transform-origin')).toContain('px -4px');
  });

  test.each([
    ['overflow: hidden', 'overflow: hidden; width: 80px; height: 40px'],
    ['transformed', 'transform: translate(40px, 30px)'],
  ])('is not clipped or displaced by an %s ancestor', async (_, style) => {
    const page = await mount(`<div style="margin: 80px 120px; ${style}">${popover()}</div>`);

    const surface = await open(page);

    expect(box(surface).top - controls(page).bottom).toBeCloseTo(4, 0);
    expect(isHittable(get(page, 'input'))).toBe(true);
  });

  test('follows its trigger while the page scrolls, and hides when it is out of sight', async () => {
    const page = await mount(
      `<div id="scroller" style="overflow: auto; height: 200px; margin-top: 40px">
         <div style="height: 80px"></div>${popover()}<div style="height: 600px"></div>
       </div>`,
    );
    const surface = await open(page);
    const scroller = get(page, '#scroller');
    const input = get(page, 'input');
    const visible = () => surface.checkVisibility({ opacityProperty: true });

    scroller.scrollTop = 40;
    await vi.waitFor(() => expect(box(surface).top - controls(page).bottom).toBeCloseTo(4, 0));
    expect(visible()).toBe(true);
    scroller.scrollTop = 400;
    await vi.waitFor(() => expect(visible()).toBe(false));
    expect(deepActiveElement()).toBe(input);
    scroller.scrollTop = 0;

    await vi.waitFor(() => expect(visible()).toBe(true));
  });

  test('can be reopened while it is closing', async () => {
    const page = await mount(around(popover()));
    const host = get<Popover>(page, 'shadcn-popover');
    await open(page);

    host.open = false;
    await host.updateComplete;
    await content(page).updateComplete;
    expect(isShown(page)).toBe(true);
    host.open = true;
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(isShown(page)).toBe(true);
    expect(isHittable(get(page, 'input'))).toBe(true);
    await press('{Escape}');
    expect(host.open).toBe(false);
  });

  test('takes its exit animation, then leaves the top layer', async () => {
    const page = await mount(around(popover()));
    const host = get<Popover>(page, 'shadcn-popover');
    const surface = await open(page);

    host.open = false;
    await host.updateComplete;
    await content(page).updateComplete;

    expect(surface.getAnimations()).toHaveLength(1);
    await vi.waitFor(() => expect(isShown(page)).toBe(false));
  });

  test('removing it while open leaves Escape to the next layer', async () => {
    const page = await mount(
      `<shadcn-dialog open><shadcn-dialog-content>${popover()}</shadcn-dialog-content></shadcn-dialog>`,
    );
    await open(page);

    get(page, 'shadcn-popover').remove();
    await settle();
    await press('{Escape}');

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });
});

describe('a popover in a dialog', () => {
  const inDialog = `
    <shadcn-dialog open>
      <shadcn-dialog-content>
        <shadcn-dialog-title>Edit</shadcn-dialog-title>
        <p>Some text in the dialog.</p>
        ${popover()}
      </shadcn-dialog-content>
    </shadcn-dialog>
  `;
  const dialogOpen = (page: ParentNode) => get<Dialog>(page, 'shadcn-dialog').open;
  const popoverOpen = (page: ParentNode) => get<Popover>(page, 'shadcn-popover').open;

  test('shows above it and can be used', async () => {
    const page = await mount(inDialog);

    await open(page);

    expect(isHittable(get(page, 'input'))).toBe(true);
    await vi.waitFor(() => expect(deepActiveElement()).toBe(get(page, 'input')));
  });

  test('takes the first Escape, and the dialog the second', async () => {
    const page = await mount(inDialog);
    await open(page);

    await press('{Escape}');
    expect([popoverOpen(page), dialogOpen(page)]).toEqual([false, true]);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    await press('{Escape}');

    expect(dialogOpen(page)).toBe(false);
  });

  test.each(['the panel of the dialog', 'the overlay'])('a press on %s closes only the popover', async (where) => {
    const page = await mount(inDialog);
    await open(page);
    const dialog = get(page, 'shadcn-dialog-content');

    if (where === 'the overlay') await userEvent.click(part(dialog, 'overlay'), { position: { x: 5, y: 5 } });
    else await userEvent.click(get(page, 'p'));
    await settle();

    expect([popoverOpen(page), dialogOpen(page)]).toEqual([false, true]);
  });

  test('closes with its dialog', async () => {
    const page = await mount(inDialog);
    await open(page);

    get<Dialog>(page, 'shadcn-dialog').open = false;
    await settle();

    expect(popoverOpen(page)).toBe(false);
  });

  test('open from the start alongside its dialog, is on top of it', async () => {
    const page = await mount(inDialog.replace('<shadcn-popover ', '<shadcn-popover open '));
    await arrived(page);

    expect(isHittable(get(page, 'input'))).toBe(true);
    await press('{Escape}');

    expect([popoverOpen(page), dialogOpen(page)]).toEqual([false, true]);
  });

  test('a dialog opened from a popover keeps the popover open beneath it', async () => {
    const page = await mount(
      around(
        popover(`
          <shadcn-dialog>
            <shadcn-dialog-trigger><shadcn-button>More</shadcn-button></shadcn-dialog-trigger>
            <shadcn-dialog-content><shadcn-dialog-title>More</shadcn-dialog-title></shadcn-dialog-content>
          </shadcn-dialog>
        `),
      ),
    );
    await open(page);

    await click(get(page, 'shadcn-dialog-trigger shadcn-button'));
    expect([popoverOpen(page), dialogOpen(page)]).toEqual([true, true]);
    await press('{Escape}');

    expect([popoverOpen(page), dialogOpen(page)]).toEqual([true, false]);
    await vi.waitFor(() => expect(hasFocusWithin(get(page, 'shadcn-dialog-trigger shadcn-button'))).toBe(true));
  });
});
