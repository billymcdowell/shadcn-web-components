import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { accessibleNames, click, get, hasFocusWithin, mount, part, press, settle } from '../../../test/helpers.js';
import '../button/index.js';
import type { OpenChangeDetail } from '../dialog/index.js';
import './index.js';
import type { Drawer } from './index.js';

const markup = (rootAttributes = '', contentAttributes = '') => `
  <shadcn-drawer ${rootAttributes}>
    <shadcn-drawer-trigger><shadcn-button>Move goal</shadcn-button></shadcn-drawer-trigger>
    <shadcn-drawer-content ${contentAttributes}>
      <shadcn-drawer-header><shadcn-drawer-title>Daily goal</shadcn-drawer-title></shadcn-drawer-header>
      <shadcn-drawer-close><button>Done</button></shadcn-drawer-close>
    </shadcn-drawer-content>
  </shadcn-drawer>
`;

const root = (page: ParentNode) => get<Drawer>(page, 'shadcn-drawer');
const trigger = (page: ParentNode) => get(page, 'shadcn-drawer-trigger shadcn-button');
const native = (page: ParentNode) =>
  get<HTMLDialogElement>(get(page, 'shadcn-drawer-content').shadowRoot!, 'dialog');

async function opened(rootAttributes = '', contentAttributes = '') {
  const page = await mount(markup(rootAttributes, contentAttributes));
  await click(trigger(page));
  return page;
}

/** A press outside, Escape, and a close request that no key made, as Android's back gesture does. */
async function tryToDismiss(page: ParentNode): Promise<void> {
  await userEvent.click(native(page), { position: { x: 5, y: 5 } });
  await press('{Escape}');
  native(page).dispatchEvent(new Event('cancel', { cancelable: true }));
  await settle();
}

describe('shadcn-drawer', () => {
  test('is a dialog named by its title', async () => {
    const page = await opened();

    expect(await accessibleNames(page, 'dialog')).toEqual(['Daily goal']);
  });

  test.each(['bottom', 'top', 'left', 'right'])('from the %s, slides in from off screen with focus inside', async (side) => {
    const page = await mount(
      `<div style="--transition-base: 20s linear">${markup('', `direction="${side}"`)}</div>`,
    );

    await click(trigger(page));

    const content = get(page, 'shadcn-drawer-content');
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

  test('Escape closes it and returns focus to the trigger', async () => {
    const page = await opened();
    const details: OpenChangeDetail[] = [];
    root(page).addEventListener('drawer-open-change', (event) =>
      details.push((event as CustomEvent<OpenChangeDetail>).detail),
    );

    await press('{Escape}');

    expect(details).toEqual([{ open: false, reason: 'escape-key' }]);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
    expect(native(page).open).toBe(false);
  });

  test.each([
    ['the drawer', 'dismissible="false"', ''],
    ['its content', '', 'dismissible="false"'],
  ])('with dismissible="false" on %s, only closing from inside closes it', async (_, onRoot, onContent) => {
    const page = await opened(onRoot, onContent);

    await tryToDismiss(page);

    expect(root(page).open).toBe(true);
    expect(native(page).open).toBe(true);
    await click(get(page, 'shadcn-drawer-close button'));
    expect(root(page).open).toBe(false);
  });
});
