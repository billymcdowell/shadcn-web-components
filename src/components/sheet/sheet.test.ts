import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { accessibleNames, click, get, hasFocusWithin, mount, part, press, settle } from '../../../test/helpers.js';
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

  /** Focus moves in while the panel is still off screen, which must not scroll it into place. */
  test.each(['right', 'left', 'top', 'bottom'])('from the %s, slides in from off screen with focus inside', async (side) => {
    const page = await mount(
      `<div style="--transition-base: 20s linear">${markup.replace('<shadcn-sheet-content>', `<shadcn-sheet-content side="${side}">`)}</div>`,
    );

    await click(trigger(page));

    const content = get(page, 'shadcn-sheet-content');
    const panel = part(content, 'content').getBoundingClientRect();
    const shown = {
      right: innerWidth - panel.left,
      left: panel.right,
      top: panel.bottom,
      bottom: innerHeight - panel.top,
    }[side]!;
    const full = side === 'right' || side === 'left' ? panel.width : panel.height;
    expect(hasFocusWithin(content)).toBe(true);
    expect(shown).toBeLessThan(full / 2);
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
