import { describe, expect, test, vi } from 'vitest';
import { page as screen } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  finger,
  get,
  isHittable,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { ContextMenu, ContextMenuContent, OpenChangeDetail } from './index.js';

type Markup = string;

const item = (text: Markup, attributes = '') => `<shadcn-context-menu-item ${attributes}>${text}</shadcn-context-menu-item>`;
const threeItems = item('Back') + item('Forward') + item('Reload');
const sub = (label: string, content: Markup) => `
  <shadcn-context-menu-sub>
    <shadcn-context-menu-sub-trigger>${label}</shadcn-context-menu-sub-trigger>
    <shadcn-context-menu-sub-content>${content}</shadcn-context-menu-sub-content>
  </shadcn-context-menu-sub>
`;

const area = (inner: Markup = 'Right-click here', attributes = '') =>
  `<shadcn-context-menu-trigger style="width: 300px; height: 160px" ${attributes}>${inner}</shadcn-context-menu-trigger>`;

const menu = (content: Markup = threeItems, trigger: Markup = area(), contentAttributes = ''): Markup => `
  <shadcn-context-menu>
    ${trigger}
    <shadcn-context-menu-content ${contentAttributes}>${content}</shadcn-context-menu-content>
  </shadcn-context-menu>
`;

const host = (page: ParentNode) => get<ContextMenu>(page, 'shadcn-context-menu');
const trigger = (page: ParentNode) => get(page, 'shadcn-context-menu-trigger');
const content = (page: ParentNode) => get<ContextMenuContent>(page, 'shadcn-context-menu-content');
const panel = (of: Element) => part(of, 'content');
const box = (page: ParentNode) => panel(content(page)).getBoundingClientRect();

function named(page: ParentNode, text: string): HTMLElement {
  const all = page.querySelectorAll<HTMLElement>(
    [
      'shadcn-context-menu-item',
      'shadcn-context-menu-checkbox-item',
      'shadcn-context-menu-radio-item',
      'shadcn-context-menu-sub-trigger',
    ].join(),
  );
  const found = [...all].find((element) => element.textContent?.trim() === text);
  if (!found) throw new Error(`No item reads ${text}`);
  return found;
}

/** What has focus: an item by its text, a menu by `menu`, or the element's id. */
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

/** A right click at a point inside `element`. */
async function rightClick(element: Element, x = 40, y = 30): Promise<void> {
  await userEvent.click(element, { button: 'right', position: { x, y } });
  await settle();
}

/** Where the point of a right click inside `element` is in the viewport. */
const pointIn = (element: Element, x = 40, y = 30) => {
  const at = element.getBoundingClientRect();
  return { x: at.left + x, y: at.top + y };
};

/** Whether each `contextmenu` that reached `page` was taken from the browser. */
function browserMenu(page: Element): boolean[] {
  const prevented: boolean[] = [];
  page.addEventListener('contextmenu', (event) => prevented.push(event.defaultPrevented));
  return prevented;
}

async function opened(markup = menu()) {
  await screen.viewport(900, 700);
  const page = await mount(`<div style="padding: 40px">${markup}</div>`);
  await rightClick(trigger(page));
  await arrived(content(page));
  await reads('menu');
  return page;
}

describe('opening with the pointer', () => {
  test('a right click opens it at the pointer, in place of the browser’s menu', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`<div style="padding: 40px">${menu()}</div>`);
    const prevented = browserMenu(page);

    await rightClick(trigger(page));
    await arrived(content(page));

    const at = pointIn(trigger(page));
    expect(Math.abs(box(page).left - at.x)).toBeLessThan(2);
    expect(Math.abs(box(page).top - (at.y + 4))).toBeLessThan(2);
    expect(prevented).toEqual([true]);
    expect(host(page).open).toBe(true);
    await reads('menu');
    await press('{ArrowDown}');
    expect(focused()).toBe('Back');
  });

  test('right to left, it opens on the other side of the pointer', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`<div dir="rtl" style="padding: 40px 300px">${menu()}</div>`);

    await rightClick(trigger(page), 40, 30);
    await arrived(content(page));

    expect(Math.abs(box(page).right - pointIn(trigger(page)).x)).toBeLessThan(2);
  });

  test('a second right click moves it, and the browser’s menu stays away', async () => {
    const page = await opened();
    const prevented = browserMenu(page);

    await rightClick(trigger(page), 250, 100);
    await arrived(content(page));

    const at = pointIn(trigger(page), 250, 100);
    await vi.waitFor(() => expect(Math.abs(box(page).left - at.x)).toBeLessThan(2));
    expect(Math.abs(box(page).top - (at.y + 4))).toBeLessThan(2);
    expect(prevented).toEqual([true]);
    expect(host(page).open).toBe(true);
    await reads('menu');
  });

  test('over its own menu the browser’s menu does not appear either', async () => {
    const page = await opened();
    const prevented = browserMenu(page);

    await rightClick(named(page, 'Forward'), 5, 5);

    expect(prevented).toEqual([true]);
    expect(host(page).open).toBe(true);
  });

  test('a press elsewhere in the area closes it', async () => {
    const page = await opened();

    await userEvent.click(trigger(page), { position: { x: 280, y: 140 } });
    await settle();

    expect(host(page).open).toBe(false);
  });

  test('only the trigger area opens it', async () => {
    const page = await mount(
      `<shadcn-context-menu>${area()}<p>Outside the area</p>
        <shadcn-context-menu-content>${threeItems}</shadcn-context-menu-content></shadcn-context-menu>`,
    );
    const prevented = browserMenu(page);

    await rightClick(get(page, 'p'), 5, 5);

    expect(prevented).toEqual([false]);
    expect(host(page).open).toBe(false);
  });

  test('a disabled area leaves the browser’s menu', async () => {
    const page = await mount(menu(threeItems, area('Here', 'disabled')));
    const prevented = browserMenu(page);

    await rightClick(trigger(page));

    expect(prevented).toEqual([false]);
    expect(host(page).open).toBe(false);
  });

  test('nested content keeps the browser’s menu by stopping the event', async () => {
    const page = await mount(menu(threeItems, area('<input aria-label="Name" />')));
    const seen: Event[] = [];
    get(page, 'input').addEventListener('contextmenu', (event) => {
      seen.push(event);
      event.stopPropagation();
    });

    await rightClick(get(page, 'input'), 5, 5);

    expect(seen.map((event) => event.defaultPrevented)).toEqual([false]);
    expect(host(page).open).toBe(false);
  });

  test('refusing to open leaves the browser’s menu', async () => {
    const page = await mount(menu());
    page.addEventListener('context-menu-open-change', (event) => event.preventDefault());
    const prevented = browserMenu(page);

    await rightClick(trigger(page));

    expect(prevented).toEqual([false]);
    expect(host(page).open).toBe(false);
  });

  test('a menu inside the area of another opens alone', async () => {
    const inner = `<shadcn-context-menu id="inner">
      <shadcn-context-menu-trigger id="inner-area" style="width: 80px; height: 40px">Inner</shadcn-context-menu-trigger>
      <shadcn-context-menu-content>${item('Inner action')}</shadcn-context-menu-content>
    </shadcn-context-menu>`;
    const page = await mount(menu(threeItems, area(inner)));

    await rightClick(get(page, '#inner-area'), 10, 10);

    expect([host(page).open, get<ContextMenu>(page, '#inner').open]).toEqual([false, true]);
  });

  test('without a trigger element, everything in it but the menu opens it', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`
      <shadcn-context-menu>
        <div id="old" style="width: 200px; height: 80px">Right-click here</div>
        <shadcn-context-menu-content slot="menu">${threeItems}</shadcn-context-menu-content>
      </shadcn-context-menu>`);

    await rightClick(get(page, '#old'));
    await arrived(content(page));

    expect(host(page).open).toBe(true);
    expect(isHittable(named(page, 'Reload'))).toBe(true);
  });
});

describe('opening with the keyboard', () => {
  const files = area('<div id="file" tabindex="0" style="margin: 20px; width: 120px">report.pdf</div>');

  test.each([
    ['Shift+F10', '{Shift>}{F10}{/Shift}'],
    ['the menu key', '{ContextMenu}'],
  ])('%s opens it at the focused element, on the first item', async (_, keys) => {
    await screen.viewport(900, 700);
    const page = await mount(menu(threeItems, files));
    const file = get(page, '#file');
    file.focus();

    await press(keys);
    await arrived(content(page));

    await reads('Back');
    const at = file.getBoundingClientRect();
    expect(Math.abs(box(page).left - (at.left + at.width / 2))).toBeLessThan(2);
    expect(Math.abs(box(page).top - (at.top + at.height / 2 + 4))).toBeLessThan(2);
    await press('{Escape}');
    expect(focused()).toBe('file');
  });

  test('a contextmenu event from the keyboard goes to the first item', async () => {
    const page = await mount(menu(threeItems, files));
    const file = get(page, '#file');
    file.focus();

    file.dispatchEvent(
      new PointerEvent('contextmenu', { pointerType: '', bubbles: true, composed: true, cancelable: true }),
    );
    await settle();

    await reads('Back');
  });
});

describe('where focus returns', () => {
  const beside = (markup: Markup) => `<input aria-label="Search" id="search" />${markup}`;

  test.each([
    ['Escape', () => press('{Escape}')],
    ['choosing an item', () => click(document.querySelector('shadcn-context-menu-item')!)],
  ])('after a right click, %s returns focus to where it was', async (_, leave) => {
    const page = await mount(beside(menu()));
    get(page, '#search').focus();
    await rightClick(trigger(page));
    await arrived(content(page));
    await reads('menu');

    await leave();

    expect(host(page).open).toBe(false);
    expect(focused()).toBe('search');
  });

  test('after a second right click too', async () => {
    await screen.viewport(900, 700);
    const page = await mount(beside(menu()));
    get(page, '#search').focus();
    await rightClick(trigger(page));
    await arrived(content(page));
    await rightClick(trigger(page), 250, 100);
    await arrived(content(page));
    await reads('menu');

    await press('{Escape}');

    expect(focused()).toBe('search');
  });

  test('a right click on something focusable returns focus to it', async () => {
    const page = await mount(beside(menu(threeItems, area('<div id="file" tabindex="0">report.pdf</div>'))));
    get(page, '#search').focus();
    await rightClick(get(page, '#file'), 5, 5);
    await arrived(content(page));
    await reads('menu');

    await press('{Escape}');

    expect(focused()).toBe('file');
  });
});

describe('a long press', () => {
  // Safari on iOS sends a finger's pointer events and no `contextmenu`.
  const held = () => new Promise((resolve) => setTimeout(resolve, 700));

  async function down() {
    await screen.viewport(900, 700);
    const page = await mount(`<div style="padding: 40px">${menu(threeItems, area('<a href="#file">report.pdf</a>'))}</div>`);
    const link = get(page, 'a');
    const at = pointIn(link, 5, 5);
    finger(link, 'pointerdown', at.x, at.y);
    return { page, link, at };
  }

  test('opens it under the finger, and the lift does not follow a link there', async () => {
    const { page, link, at } = await down();

    await vi.waitFor(() => expect(host(page).open).toBe(true), { timeout: 2000 });
    await arrived(content(page));
    finger(link, 'pointerup', at.x, at.y);
    const followed = link.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));

    expect(followed).toBe(false);
    expect(Math.abs(box(page).left - at.x)).toBeLessThan(2);
    expect(host(page).open).toBe(true);
  });

  /** The mouse events and the click Safari may send after a finger lifts, and the focus that goes with them. */
  function pressAfterwards(target: HTMLElement): void {
    const mouse = (type: string) =>
      target.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, cancelable: true, detail: 1 }));
    if (mouse('mousedown')) target.closest<HTMLElement>('[tabindex]')?.focus();
    mouse('mouseup');
    mouse('click');
  }

  async function heldOpen() {
    await screen.viewport(900, 700);
    const page = await mount(`<div style="padding: 40px">${menu(threeItems, area('Hold here', 'tabindex="0"'))}</div>`);
    const chosen: string[] = [];
    page.addEventListener('context-menu-select', (event) => chosen.push((event.target as Element).textContent!));
    const at = pointIn(trigger(page), 5, 5);
    finger(trigger(page), 'pointerdown', at.x, at.y);
    await vi.waitFor(() => expect(host(page).open).toBe(true), { timeout: 2000 });
    await arrived(content(page));
    finger(trigger(page), 'pointerup', at.x, at.y);
    return { page, chosen };
  }

  test('stays open when the lift presses an area that takes focus', async () => {
    const { page } = await heldOpen();

    pressAfterwards(trigger(page));
    await settle();

    expect(host(page).open).toBe(true);
    expect(content(page).contains(deepActiveElement()) || deepActiveElement() === panel(content(page))).toBe(true);
  });

  test.each([
    ['without a press', () => {}],
    ['after its click', pressAfterwards],
  ])('stays open when the lift moves focus %s', async (_, before) => {
    const { page } = await heldOpen();

    before(trigger(page));
    trigger(page).focus();
    await settle();

    expect(host(page).open).toBe(true);
  });

  test('chooses nothing when the lift lands on an item', async () => {
    const { page, chosen } = await heldOpen();

    pressAfterwards(part(named(page, 'Back'), 'item'));
    await settle();

    expect(chosen).toEqual([]);
    expect(host(page).open).toBe(true);
  });

  test('chooses an item with the next tap, however soon', async () => {
    const { page, chosen } = await heldOpen();

    const back = part(named(page, 'Back'), 'item');
    finger(back, 'pointerdown', 0, 0);
    finger(back, 'pointerup', 0, 0);
    pressAfterwards(back);
    await settle();

    expect(chosen).toEqual(['Back']);
    expect(host(page).open).toBe(false);
  });

  test('an item lights up under the next finger, before it lifts', async () => {
    const { page } = await heldOpen();
    const [back, reload] = ['Back', 'Reload'].map((text) => part(named(page, text), 'item'));
    const { x, y } = pointIn(back, 5, 5);

    finger(back, 'pointerdown', x, y);

    expect(deepActiveElement()).toBe(back);
    expect(getComputedStyle(back).backgroundColor).not.toBe(getComputedStyle(reload).backgroundColor);
  });

  test('chooses an item with a later click that no finger made, as a screen reader does', async () => {
    const { page, chosen } = await heldOpen();

    await held();
    named(page, 'Back').click();
    await settle();

    expect(chosen).toEqual(['Back']);
  });

  test('closes when focus leaves it later', async () => {
    const { page } = await heldOpen();

    await held();
    trigger(page).focus();
    await settle();

    expect(host(page).open).toBe(false);
  });

  test.each([
    ['is lifted early', 'pointerup', 0],
    ['moves away to scroll', 'pointermove', 40],
    ['is taken by the browser', 'pointercancel', 0],
  ])('does nothing when the finger %s', async (_, type, distance) => {
    const { page, link, at } = await down();

    finger(link, type, at.x, at.y + distance);
    await held();

    expect(host(page).open).toBe(false);
  });

  test('does nothing for an element that has been removed', async () => {
    const { page } = await down();
    const root = host(page);

    root.remove();
    await held();

    expect(root.open).toBe(false);
  });
});

describe('the menu', () => {
  const everything =
    '<shadcn-context-menu-group><shadcn-context-menu-label>Page</shadcn-context-menu-label>' +
    item('Back<shadcn-context-menu-shortcut>⌘[</shadcn-context-menu-shortcut>') +
    item('Forward', 'disabled') +
    '</shadcn-context-menu-group><shadcn-context-menu-separator></shadcn-context-menu-separator>' +
    '<shadcn-context-menu-checkbox-item checked>Bookmarks</shadcn-context-menu-checkbox-item>' +
    '<shadcn-context-menu-radio-group value="ada"><shadcn-context-menu-label>People</shadcn-context-menu-label>' +
    '<shadcn-context-menu-radio-item value="ada">Ada</shadcn-context-menu-radio-item>' +
    '<shadcn-context-menu-radio-item value="bo">Bo</shadcn-context-menu-radio-item>' +
    '</shadcn-context-menu-radio-group>' +
    sub('More', item('Save') + item('Print')) +
    item('Delete', 'variant="destructive"');

  async function byKey() {
    await screen.viewport(900, 700);
    const page = await mount(menu(everything));
    trigger(page).tabIndex = 0;
    trigger(page).focus();
    await press('{Shift>}{F10}{/Shift}');
    await arrived(content(page));
    await reads('Back⌘[');
    return page;
  }

  test('has a name of its own, and its parts have roles and states', async () => {
    const page = await byKey();
    named(page, 'More').focus();
    await press('{ArrowRight}');
    await reads('Save');

    const nodes = await accessibleNodes(page);
    const of = (role: string) => nodes.filter((node) => node.role === role);

    expect(of('menu').map((node) => node.name)).toEqual(['Context menu', 'More']);
    expect(of('group').map((node) => node.name)).toEqual(['Page', 'People']);
    expect(of('menuitemcheckbox').map((node) => [node.name, String(node.checked)])).toEqual([['Bookmarks', 'true']]);
    expect(of('menuitemradio').map((node) => [node.name, String(node.checked ?? false)])).toEqual([
      ['Ada', 'true'],
      ['Bo', 'false'],
    ]);
  });

  test.each([
    ['aria-label', 'aria-label="File actions"'],
    ['label', 'label="File actions"'],
  ])('%s on the content renames it', async (_, attribute) => {
    const page = await opened(menu(threeItems, area(), attribute));

    expect(await accessibleNames(page, 'menu')).toEqual(['File actions']);
  });

  test('arrows, typing and submenus work as in every menu', async () => {
    await byKey();

    await press('{End}');
    expect(focused()).toBe('Delete');
    await press('{ArrowUp}');
    await press('{ArrowRight}');
    await reads('Save');
    await press('{ArrowLeft}');
    await reads('More');
    await press('a');
    expect(focused()).toBe('Ada');
  });

  test('a choice fires context-menu events and closes it', async () => {
    const page = await byKey();
    const seen: [string, unknown][] = [];
    for (const type of [
      'context-menu-select',
      'context-menu-checked-change',
      'context-menu-value-change',
      'context-menu-open-change',
    ]) {
      page.addEventListener(type, (event) => seen.push([type, (event as CustomEvent).detail]));
    }

    named(page, 'Bo').focus();
    await press('{Enter}');
    named(page, 'Bookmarks').focus();
    await press('{Enter}');
    named(page, 'Delete').focus();
    await press('{Enter}');

    expect(seen).toEqual([
      ['context-menu-value-change', { value: 'bo' }],
      ['context-menu-select', null],
      ['context-menu-checked-change', { checked: false }],
      ['context-menu-select', null],
      ['context-menu-select', null],
      ['context-menu-open-change', { open: false, reason: 'item-press' }],
    ]);
    expect(host(page).open).toBe(false);
  });

  test('says why it opened', async () => {
    const page = await mount(menu());
    const seen: OpenChangeDetail[] = [];
    page.addEventListener('context-menu-open-change', (event) => seen.push((event as CustomEvent).detail));

    await rightClick(trigger(page));
    await arrived(content(page));
    await press('{Escape}');

    expect(seen).toEqual([
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'escape-key' },
    ]);
  });

  test('a script opens it on its area, and at x and y, and fires nothing', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`<div style="padding: 40px">${menu()}</div>`);
    const seen: Event[] = [];
    page.addEventListener('context-menu-open-change', (event) => seen.push(event));

    host(page).open = true;
    await arrived(content(page));
    const inside = trigger(page).getBoundingClientRect();
    expect(box(page).left).toBeGreaterThanOrEqual(inside.left);
    expect(box(page).left).toBeLessThanOrEqual(inside.right);
    host(page).open = false;
    await vi.waitFor(() => expect(panel(content(page)).matches(':popover-open')).toBe(false));

    content(page).x = 300;
    content(page).y = 200;
    content(page).open = true;
    await arrived(content(page));

    expect([Math.round(box(page).left), Math.round(box(page).top)]).toEqual([300, 204]);
    expect(seen).toEqual([]);
  });

  test('is not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${menu()}</div>`);

    await rightClick(trigger(page), 10, 10);
    await arrived(content(page));

    expect(isHittable(named(page, 'Reload'))).toBe(true);
  });

  test('stays on screen when opened near the corner of the window', async () => {
    const page = await mount(
      `<div style="position: fixed; bottom: 0; right: 0">${menu(threeItems, area('Here', ''))}</div>`,
    );

    await rightClick(trigger(page), 290, 150);
    await arrived(content(page));

    expect(box(page).height).toBeGreaterThan(0);
    expect(box(page).bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(box(page).right).toBeLessThanOrEqual(window.innerWidth);
    expect(box(page).left).toBeGreaterThanOrEqual(0);
  });

  test('has the base-nova width, and a submenu too', async () => {
    const page = await opened(menu(item('A') + sub('B', item('C'))));

    named(page, 'B').focus();
    await press('{ArrowRight}');
    await reads('C');
    const submenu = get(page, 'shadcn-context-menu-sub-content');
    await arrived(submenu);

    expect(box(page).width).toBe(144);
    expect(panel(submenu).getBoundingClientRect().width).toBe(144);
  });

  test('axe finds nothing, light or dark, open with a submenu', async () => {
    const page = await byKey();
    named(page, 'More').focus();
    await press('{ArrowRight}');
    await reads('Save');
    await arrived(get(page, 'shadcn-context-menu-sub-content'));

    expect(await axeViolations(page)).toEqual([]);
  });

  test('in a dialog, shows above it and Escape closes only the menu', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Files</shadcn-dialog-title>
          ${menu()}
        </shadcn-dialog-content>
      </shadcn-dialog>`);

    await rightClick(trigger(page));
    await arrived(content(page));
    expect(isHittable(named(page, 'Reload'))).toBe(true);
    await reads('menu');
    await press('{Escape}');

    expect(host(page).open).toBe(false);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });
});
