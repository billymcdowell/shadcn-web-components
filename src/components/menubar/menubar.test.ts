import { describe, expect, test, vi } from 'vitest';
import { page as screen } from 'vitest/browser';
import {
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { MenubarMenu, OpenChangeDetail } from './index.js';

type Markup = string;

const item = (text: Markup, attributes = '') => `<shadcn-menubar-item ${attributes}>${text}</shadcn-menubar-item>`;
const sub = (label: string, content: Markup) => `
  <shadcn-menubar-sub>
    <shadcn-menubar-sub-trigger>${label}</shadcn-menubar-sub-trigger>
    <shadcn-menubar-sub-content>${content}</shadcn-menubar-sub-content>
  </shadcn-menubar-sub>
`;
const one = (label: string, content: Markup, attributes = '') => `
  <shadcn-menubar-menu>
    <shadcn-menubar-trigger ${attributes}>${label}</shadcn-menubar-trigger>
    <shadcn-menubar-content>${content}</shadcn-menubar-content>
  </shadcn-menubar-menu>
`;

const file = one('File', item('New') + sub('Share', item('Email') + item('Message')) + item('Print'));
const edit = one('Edit', item('Undo') + item('Redo'));
const view = one('View', item('Zoom') + item('Reload'));
const bar = (menus: Markup = file + edit + view, attributes = 'aria-label="Application"') =>
  `<shadcn-menubar ${attributes}>${menus}</shadcn-menubar>`;
const between = (markup: Markup) => `<button id="before">Before</button>${markup}<button id="after">After</button>`;

const triggers = (page: ParentNode) => [...page.querySelectorAll<HTMLElement>('shadcn-menubar-trigger')];
const trigger = (page: ParentNode, label: string) => {
  const found = triggers(page).find((each) => each.textContent?.trim() === label);
  if (!found) throw new Error(`No trigger reads ${label}`);
  return found;
};
const button = (page: ParentNode, label: string) => part(trigger(page, label), 'trigger');
const menuOf = (page: ParentNode, label: string) => trigger(page, label).parentElement as MenubarMenu;
const contentOf = (page: ParentNode, label: string) =>
  get(menuOf(page, label), ':scope > shadcn-menubar-content');
const panel = (of: Element) => part(of, 'content');
const openMenus = (page: ParentNode) =>
  [...page.querySelectorAll<MenubarMenu>('shadcn-menubar-menu')]
    .filter((menu) => menu.open)
    .map((menu) => menu.querySelector('shadcn-menubar-trigger')!.textContent!.trim());

function named(page: ParentNode, text: string): HTMLElement {
  const all = page.querySelectorAll<HTMLElement>(
    [
      'shadcn-menubar-item',
      'shadcn-menubar-checkbox-item',
      'shadcn-menubar-radio-item',
      'shadcn-menubar-sub-trigger',
    ].join(),
  );
  const found = [...all].find((element) => element.textContent?.trim() === text);
  if (!found) throw new Error(`No item reads ${text}`);
  return found;
}

/** What has focus: a trigger or item by its text, a menu by `menu`, or the element's id. */
function focused(): string {
  const active = deepActiveElement();
  if (!active) return '';
  const owner = (active.getRootNode() as ShadowRoot).host;
  if (active.getAttribute('role')?.startsWith('menuitem')) return owner.textContent!.trim();
  if (active.getAttribute('role') === 'menu') return owner.localName.endsWith('sub-content') ? 'submenu' : 'menu';
  return active.id || active.localName;
}
const reads = (name: string) => vi.waitFor(() => expect(focused()).toBe(name));

/** Waits until the panel is placed and has stopped moving. */
async function arrived(of: Element): Promise<void> {
  const surface = panel(of);
  await vi.waitFor(() => {
    expect(surface.matches(':popover-open')).toBe(true);
    expect(surface.checkVisibility({ visibilityProperty: true })).toBe(true);
    expect(surface.getAnimations()).toHaveLength(0);
  });
}

async function pointAt(element: Element, dx = 0): Promise<void> {
  const box = element.getBoundingClientRect();
  await movePointer(box.x + box.width / 2 + dx, box.y + box.height / 2);
  await settle();
}

async function mounted(markup = bar()) {
  await screen.viewport(900, 700);
  return mount(`<div style="padding: 20px 60px">${between(markup)}</div>`);
}

/** Opens a menu from its trigger with the keyboard. */
async function openByKey(page: ParentNode, label: string, first: string, key = '{Enter}') {
  trigger(page, label).focus();
  await press(key);
  await arrived(contentOf(page, label));
  await reads(first);
}

describe('the bar', () => {
  test('is one Tab stop, and comes back to the trigger last used', async () => {
    const page = await mounted();
    get(page, '#before').focus();

    await press('{Tab}');
    expect(focused()).toBe('File');
    await press('{ArrowRight}');
    await press('{Tab}');
    expect(focused()).toBe('after');
    await press('{Shift>}{Tab}{/Shift}');

    expect(focused()).toBe('Edit');
  });

  test('arrows move along the triggers and go round, Home and End jump', async () => {
    const page = await mounted();
    trigger(page, 'File').focus();

    const seen: string[] = [];
    for (const key of ['{ArrowRight}', '{ArrowRight}', '{ArrowRight}', '{ArrowLeft}', '{Home}', '{End}']) {
      await press(key);
      seen.push(focused());
    }

    expect(seen).toEqual(['Edit', 'View', 'File', 'View', 'File', 'View']);
    expect(openMenus(page)).toEqual([]);
  });

  test('typing a letter goes to the trigger that starts with it', async () => {
    const page = await mounted();
    trigger(page, 'File').focus();

    await press('v');

    expect(focused()).toBe('View');
  });

  test('right to left, the arrows swap', async () => {
    const page = await mounted(`<div dir="rtl">${bar()}</div>`);
    trigger(page, 'File').focus();

    await press('{ArrowLeft}');
    expect(focused()).toBe('Edit');
    await press('{ArrowRight}');

    expect(focused()).toBe('File');
  });

  test.each([
    ['Enter', '{Enter}', 'New'],
    ['Space', ' ', 'New'],
    ['Down', '{ArrowDown}', 'New'],
    ['Up', '{ArrowUp}', 'Print'],
  ])('%s opens the menu with focus on %3$s', async (_, key, first) => {
    const page = await mounted();

    await openByKey(page, 'File', first, key);

    expect(openMenus(page)).toEqual(['File']);
  });

  test('a press opens a menu and another closes it', async () => {
    const page = await mounted();

    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));
    await reads('menu');
    await click(trigger(page, 'File'));

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('File');
  });

  test('click() on the trigger element presses it, as before', async () => {
    const page = await mounted();

    trigger(page, 'Edit').click();
    await arrived(contentOf(page, 'Edit'));

    expect(openMenus(page)).toEqual(['Edit']);
  });

  test('Escape closes the menu and returns to its trigger', async () => {
    const page = await mounted();
    await openByKey(page, 'Edit', 'Undo');

    await press('{Escape}');

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('Edit');
  });

  test('Tab closes the menu and leaves the bar', async () => {
    const page = await mounted();
    await openByKey(page, 'Edit', 'Undo');

    await press('{Tab}');

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('after');
  });

  test('choosing an item closes the menu and returns to its trigger', async () => {
    const page = await mounted();
    await openByKey(page, 'Edit', 'Undo');

    await press('{Enter}');

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('Edit');
  });

  test('a press outside closes the menu', async () => {
    const page = await mounted();
    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    await click(get(page, '#before'));

    expect(openMenus(page)).toEqual([]);
  });

  test('a disabled trigger is reached by the arrows and opens nothing', async () => {
    const page = await mounted(bar(file + one('Edit', item('Undo'), 'disabled') + view));
    trigger(page, 'File').focus();

    await press('{ArrowRight}');
    expect(focused()).toBe('Edit');
    await press('{Enter}');
    await press('{ArrowDown}');
    await userEvent.click(button(page, 'Edit'), { force: true });
    await settle();

    expect(openMenus(page)).toEqual([]);
  });
});

describe('with a menu open', () => {
  test('the inline arrows move to the menu beside, and go round', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');

    const seen: unknown[] = [];
    for (const [key, first] of [
      ['{ArrowRight}', 'Undo'],
      ['{ArrowRight}', 'Zoom'],
      ['{ArrowRight}', 'New'],
      ['{ArrowLeft}', 'Zoom'],
    ]) {
      await press(key);
      await reads(first);
      seen.push(openMenus(page));
    }

    expect(seen).toEqual([['Edit'], ['View'], ['File'], ['View']]);
    await press('{Escape}');
    expect(focused()).toBe('View');
  });

  test('a submenu takes the inline arrows first', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');
    await press('{ArrowDown}');

    await press('{ArrowRight}');
    await reads('Email');
    expect(openMenus(page)).toEqual(['File']);
    await press('{ArrowLeft}');
    await reads('Share');
    expect(openMenus(page)).toEqual(['File']);
    await press('{ArrowRight}');
    await reads('Email');
    await press('{ArrowRight}');
    await reads('Undo');

    expect(openMenus(page)).toEqual(['Edit']);
  });

  test('right to left, the arrows swap in the menu too', async () => {
    const page = await mounted(`<div dir="rtl">${bar()}</div>`);
    await openByKey(page, 'File', 'New');

    await press('{ArrowLeft}');

    await reads('Undo');
  });

  test('an arrow on a trigger opens the next menu and keeps focus on the bar', async () => {
    const page = await mounted();
    trigger(page, 'File').focus();
    menuOf(page, 'File').open = true;
    await arrived(contentOf(page, 'File'));
    trigger(page, 'File').focus();

    await press('{ArrowRight}');
    await arrived(contentOf(page, 'Edit'));

    expect(focused()).toBe('Edit');
    expect(openMenus(page)).toEqual(['Edit']);
    await press('{ArrowDown}');
    expect(focused()).toBe('Undo');
  });

  test('the pointer on another trigger moves to its menu, and Escape returns there', async () => {
    const page = await mounted();
    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    await pointAt(trigger(page, 'Edit'));
    await arrived(contentOf(page, 'Edit'));

    expect(openMenus(page)).toEqual(['Edit']);
    await reads('menu');
    await press('{Escape}');
    expect(focused()).toBe('Edit');
  });

  test('a press on the trigger of a menu that hover opened keeps it open, the next closes it', async () => {
    const page = await mounted();
    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));
    await pointAt(trigger(page, 'Edit'));
    await arrived(contentOf(page, 'Edit'));

    await click(trigger(page, 'Edit'));
    expect(openMenus(page)).toEqual(['Edit']);
    await reads('menu');
    await click(trigger(page, 'Edit'));

    expect(openMenus(page)).toEqual([]);
  });

  test('a pointer resting on a trigger does not undo a move made with the keys', async () => {
    const page = await mounted();
    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    await press('{ArrowRight}');
    await arrived(contentOf(page, 'Edit'));

    expect(openMenus(page)).toEqual(['Edit']);
  });

  test('hover opens nothing while every menu is closed', async () => {
    const page = await mounted();

    await pointAt(trigger(page, 'Edit'));
    await pointAt(trigger(page, 'File'));

    expect(openMenus(page)).toEqual([]);
  });

  test('a finger moving over the bar is not a hover', async () => {
    const page = await mounted();
    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    button(page, 'Edit').dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'touch', bubbles: true, composed: true }),
    );
    await settle();

    expect(openMenus(page)).toEqual(['File']);
  });

  test('a refused close keeps the menu that is open', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');
    page.addEventListener('menubar-open-change', (event) => {
      if (!(event as CustomEvent<OpenChangeDetail>).detail.open) event.preventDefault();
    });

    await press('{ArrowRight}');

    expect(openMenus(page)).toEqual(['File']);
    expect(focused()).toBe('New');
  });

  test('only one is open, also when a script opens another', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');

    menuOf(page, 'View').open = true;
    await settle();

    expect(openMenus(page)).toEqual(['View']);
  });
});

describe('events', () => {
  test('say which menu changed and why', async () => {
    const page = await mounted();
    const seen: [string, boolean, string][] = [];
    page.addEventListener('menubar-open-change', (event) => {
      const { open, reason } = (event as CustomEvent<OpenChangeDetail>).detail;
      const menu = event.target as Element;
      seen.push([menu.querySelector('shadcn-menubar-trigger')!.textContent!, open, reason]);
    });

    await openByKey(page, 'File', 'New');
    await press('{ArrowRight}');
    await reads('Undo');
    await press('{Escape}');

    expect(seen).toEqual([
      ['File', true, 'trigger-press'],
      ['File', false, 'focus-out'],
      ['Edit', true, 'trigger-press'],
      ['Edit', false, 'escape-key'],
    ]);
  });

  test('a choice fires menubar events', async () => {
    const page = await mounted(
      bar(
        one(
          'View',
          '<shadcn-menubar-checkbox-item>Ruler</shadcn-menubar-checkbox-item>' +
            '<shadcn-menubar-radio-group value="a"><shadcn-menubar-radio-item value="b">Bee</shadcn-menubar-radio-item></shadcn-menubar-radio-group>' +
            item('Reload'),
        ),
      ),
    );
    const seen: string[] = [];
    for (const type of ['menubar-select', 'menubar-checked-change', 'menubar-value-change']) {
      page.addEventListener(type, () => seen.push(type));
    }
    await openByKey(page, 'View', 'Ruler');

    await press('{Enter}');
    await press('{ArrowDown}');
    await press('{Enter}');
    await press('{ArrowDown}');
    await press('{Enter}');

    expect(seen).toEqual([
      'menubar-checked-change',
      'menubar-select',
      'menubar-value-change',
      'menubar-select',
      'menubar-select',
    ]);
  });

  test('menubar-menu-open still follows a menu being opened', async () => {
    const page = await mounted();
    const seen: EventTarget[] = [];
    page.addEventListener('menubar-menu-open', (event) => seen.push(event.target!));

    await openByKey(page, 'Edit', 'Undo');

    expect(seen).toEqual([menuOf(page, 'Edit')]);
  });

  test('openMenu() and closeMenu() of earlier versions still work', async () => {
    const page = await mounted();

    menuOf(page, 'Edit').openMenu();
    await arrived(contentOf(page, 'Edit'));
    await reads('Undo');
    menuOf(page, 'Edit').closeMenu();
    await settle();

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('Edit');
  });
});

describe('names, states and look', () => {
  test('has a menubar of menu items that say what they open', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');

    const nodes = await accessibleNodes(page);
    const of = (role: string) => nodes.filter((node) => node.role === role);

    expect(of('menubar').map((node) => node.name)).toEqual(['Application']);
    expect(of('menu').map((node) => node.name)).toEqual(['File']);
    const items = of('menuitem').filter((node) => ['File', 'Edit', 'View'].includes(node.name));
    expect(items.map((node) => [node.name, node.expanded ?? false])).toEqual([
      ['File', true],
      ['Edit', false],
      ['View', false],
    ]);
    expect(button(page, 'File').getAttribute('aria-haspopup')).toBe('menu');
  });

  test('an aria-label on a trigger names it and its menu', async () => {
    const page = await mounted(bar(one('⋯', item('New'), 'aria-label="More"')));
    trigger(page, '⋯').focus();
    await press('{Enter}');
    await reads('New');

    const nodes = await accessibleNodes(page);

    expect(nodes.filter((node) => node.role === 'menu').map((node) => node.name)).toEqual(['More']);
  });

  test('axe finds nothing, light or dark, closed and open', async () => {
    const page = await mounted();
    expect(await axeViolations(page)).toEqual([]);

    await openByKey(page, 'File', 'New');

    expect(await axeViolations(page)).toEqual([]);
  });

  test('has the base-nova sizes', async () => {
    const page = await mounted();
    await openByKey(page, 'File', 'New');

    expect(part(get(page, 'shadcn-menubar'), 'menubar').getBoundingClientRect().height).toBe(32);
    expect(button(page, 'File').getBoundingClientRect().height).toBe(24);
    expect(panel(contentOf(page, 'File')).getBoundingClientRect().width).toBe(144);
  });

  test.each(['ltr', 'rtl'])('in %s, checkbox and radio items have the check at the start', async (dir) => {
    const page = await mounted(
      `<div dir="${dir}">${bar(one('View', '<shadcn-menubar-checkbox-item checked>Ruler</shadcn-menubar-checkbox-item>'))}</div>`,
    );
    await openByKey(page, 'View', 'Ruler');

    const row = part(named(page, 'Ruler'), 'item').getBoundingClientRect();
    const check = get(named(page, 'Ruler').shadowRoot!, 'svg').getBoundingClientRect();

    const fromStart = dir === 'rtl' ? row.right - check.right : check.left - row.left;
    expect(fromStart).toBe(6);
  });

  test.each(['ltr', 'rtl'])('in %s, a menu opens below its trigger, 8px off and 4px back', async (dir) => {
    const page = await mounted(`<div dir="${dir}">${bar()}</div>`);
    await openByKey(page, 'Edit', 'Undo');

    const at = button(page, 'Edit').getBoundingClientRect();
    const box = panel(contentOf(page, 'Edit')).getBoundingClientRect();

    expect(Math.abs(box.top - (at.bottom + 8))).toBeLessThan(1);
    const start = dir === 'rtl' ? box.right - at.right : at.left - box.left;
    expect(Math.abs(start - 4)).toBeLessThan(1);
  });

  test('its menus are not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${bar()}</div>`);

    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    expect(isHittable(named(page, 'Print'))).toBe(true);
  });

  test('its menus stay on screen at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${bar()}</div>`);

    await click(trigger(page, 'File'));
    await arrived(contentOf(page, 'File'));

    expect(named(page, 'Print').getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  test('in a dialog, Escape closes the menu and not the dialog', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Editor</shadcn-dialog-title>
          ${bar()}
        </shadcn-dialog-content>
      </shadcn-dialog>`);
    await openByKey(page, 'File', 'New');
    expect(isHittable(named(page, 'Print'))).toBe(true);

    await press('{Escape}');

    expect(openMenus(page)).toEqual([]);
    expect(focused()).toBe('File');
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });
});
