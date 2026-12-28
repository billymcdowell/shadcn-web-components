import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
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
import '../dialog/index.js';
import type { Dialog, OpenChangeDetail } from '../dialog/index.js';
import './index.js';
import type { Sheet } from './index.js';

const markup = `
  <shadcn-sheet>
    <shadcn-sheet-trigger><shadcn-button>Filters</shadcn-button></shadcn-sheet-trigger>
    <shadcn-sheet-content>
      <shadcn-sheet-header><shadcn-sheet-title>Filter results</shadcn-sheet-title></shadcn-sheet-header>
      <shadcn-sheet-close><button>Done</button></shadcn-sheet-close>
    </shadcn-sheet-content>
  </shadcn-sheet>
`;

const root = (page: ParentNode) => get<Sheet>(page, 'shadcn-sheet');
const trigger = (page: ParentNode) => get(page, 'shadcn-sheet-trigger shadcn-button');
const native = (page: ParentNode) =>
  get<HTMLDialogElement>(get(page, 'shadcn-sheet-content').shadowRoot!, 'dialog');
const gone = (page: ParentNode) => vi.waitFor(() => expect(native(page).open).toBe(false));

async function opened() {
  const page = await mount(markup);
  await click(trigger(page));
  return page;
}

describe('shadcn-sheet', () => {
  test('is a dialog named by its title', async () => {
    const page = await opened();

    expect(await accessibleNames(page, 'dialog')).toEqual(['Filter results']);
  });

  /** Focus moves in while the panel is still off its place, which must not scroll it there. */
  test.each([
    ['right', 'ltr', 40, 0],
    ['left', 'ltr', -40, 0],
    ['top', 'ltr', 0, -40],
    ['bottom', 'ltr', 0, 40],
    ['inline-start', 'ltr', -40, 0],
    ['inline-start', 'rtl', 40, 0],
    ['inline-end', 'ltr', 40, 0],
    ['inline-end', 'rtl', -40, 0],
  ])('side="%s" in %s slides in from its edge with focus inside', async (side, dir, x, y) => {
    document.documentElement.dir = dir;
    // Paused from the outset: a busy machine can finish it before the test looks.
    const paused = '<style>shadcn-sheet-content::part(content) { animation-play-state: paused !important; }</style>';
    const page = await mount(
      paused + markup.replace('<shadcn-sheet-content>', `<shadcn-sheet-content side="${side}">`),
    );
    await click(trigger(page));
    const content = get(page, 'shadcn-sheet-content');
    const panel = part(content, 'content');
    const rest = async () => {
      panel.getAnimations().forEach((animation) => animation.finish());
      await settle();
      return panel.getBoundingClientRect();
    };
    const start = panel.getBoundingClientRect();
    expect(hasFocusWithin(content)).toBe(true);

    const end = await rest();

    expect([Math.round(start.x - end.x), Math.round(start.y - end.y)]).toEqual([x, y]);
    // At rest it touches its edge.
    const edge = side.startsWith('inline-') ? ((side === 'inline-start') === (dir === 'ltr') ? 'left' : 'right') : side;
    const distance = {
      left: end.left,
      right: innerWidth - end.right,
      top: end.top,
      bottom: innerHeight - end.bottom,
    }[edge]!;
    expect(Math.abs(distance)).toBeLessThanOrEqual(1);
  });

  test('takes three quarters of a narrow screen at the side, and --sheet-size', async () => {
    const page = await opened();
    const content = get(page, 'shadcn-sheet-content');
    const width = () => Math.round(part(content, 'content').getBoundingClientRect().width);

    expect(width()).toBe(Math.round(innerWidth * 0.75));
    content.style.setProperty('--sheet-size', '200px');
    await settle();

    expect(width()).toBe(200);
  });

  test('the footer is at the bottom of the panel', async () => {
    const page = await mount(
      markup.replace('<shadcn-sheet-close><button>Done</button></shadcn-sheet-close>', `
        <shadcn-sheet-footer><shadcn-sheet-close><button>Done</button></shadcn-sheet-close></shadcn-sheet-footer>`),
    );
    await click(trigger(page));
    const panel = part(get(page, 'shadcn-sheet-content'), 'content');
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));

    const bottom = get(page, 'shadcn-sheet-close button').getBoundingClientRect().bottom;

    expect(panel.getBoundingClientRect().bottom - bottom).toBeCloseTo(16, 0);
  });

  test('has a close button in the corner, which can be renamed or turned off', async () => {
    const page = await opened();
    const content = get(page, 'shadcn-sheet-content');
    expect(await accessibleNames(content, 'button')).toEqual(['Done', 'Close']);

    content.setAttribute('close-label', 'Fermer');
    await settle();
    expect(await accessibleNames(content, 'button')).toEqual(['Done', 'Fermer']);
    await click(part(content, 'close'));
    expect(root(page).open).toBe(false);

    content.setAttribute('show-close-button', 'false');
    await settle();
    expect(content.shadowRoot!.querySelector('[part="close"]')).toBeNull();
  });

  test('the close button is at the inline end', async () => {
    document.documentElement.dir = 'rtl';
    const page = await opened();
    const content = get(page, 'shadcn-sheet-content');
    const panel = part(content, 'content');
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));

    const close = part(content, 'close').getBoundingClientRect();

    expect(close.left - panel.getBoundingClientRect().left).toBeLessThan(20);
  });

  test('content taller than the screen scrolls inside the panel', async () => {
    const page = await mount(
      markup.replace('<shadcn-sheet-close>', '<div style="height: 2000px">Tall</div><shadcn-sheet-close>'),
    );
    await click(trigger(page));

    get(page, 'shadcn-sheet-close button').focus();
    await settle();

    expect(isHittable(get(page, 'shadcn-sheet-close button'))).toBe(true);
    expect(part(get(page, 'shadcn-sheet-content'), 'content').getBoundingClientRect().height).toBeLessThanOrEqual(innerHeight);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await opened();
    await Promise.all(
      part(get(page, 'shadcn-sheet-content'), 'content').getAnimations().map((animation) => animation.finished),
    );

    expect(await axeViolations(page)).toEqual([]);
  });

  test('a press outside closes it and returns focus to the trigger', async () => {
    const page = await opened();

    await userEvent.click(native(page), { position: { x: 5, y: 5 } });
    await settle();

    expect(root(page).open).toBe(false);
    await gone(page);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
  });

  test('says why it wants to close, and can be kept open', async () => {
    const page = await opened();
    const details: OpenChangeDetail[] = [];
    root(page).addEventListener('sheet-open-change', (event) => {
      details.push((event as CustomEvent<OpenChangeDetail>).detail);
      event.preventDefault();
    });

    await click(get(page, 'shadcn-sheet-close button'));
    await press('{Escape}');

    expect(details).toEqual([
      { open: false, reason: 'close-press' },
      { open: false, reason: 'escape-key' },
    ]);
    expect(root(page).open).toBe(true);
  });

  test('opened from a dialog, Escape closes it and leaves the dialog', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Settings</shadcn-dialog-title>
          ${markup}
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    await click(trigger(page));

    await press('{Escape}');

    expect(root(page).open).toBe(false);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });

  test('can be opened again while it is closing', async () => {
    const page = await opened();

    root(page).open = false;
    await root(page).updateComplete;
    root(page).open = true;
    await settle();
    await Promise.all(native(page).getAnimations({ subtree: true }).map((animation) => animation.finished));
    await settle();

    expect(native(page).open).toBe(true);
    expect(hasFocusWithin(get(page, 'shadcn-sheet-content'))).toBe(true);
  });
});
