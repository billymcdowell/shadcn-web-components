import { describe, expect, test, vi } from 'vitest';
import { page as screen, server } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  finger,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
  tap,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../input/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuSub,
  OpenChangeDetail,
} from './index.js';

type Markup = string;

const menu = (content: Markup, attributes = '', contentAttributes = ''): Markup => `
  <shadcn-dropdown-menu ${attributes}>
    <shadcn-dropdown-menu-trigger><shadcn-button>Options</shadcn-button></shadcn-dropdown-menu-trigger>
    <shadcn-dropdown-menu-content ${contentAttributes}>${content}</shadcn-dropdown-menu-content>
  </shadcn-dropdown-menu>
`;
const item = (text: Markup, attributes = '') => `<shadcn-dropdown-menu-item ${attributes}>${text}</shadcn-dropdown-menu-item>`;
const checkbox = (text: Markup, attributes = '') =>
  `<shadcn-dropdown-menu-checkbox-item ${attributes}>${text}</shadcn-dropdown-menu-checkbox-item>`;
const radio = (value: string, attributes = '') =>
  `<shadcn-dropdown-menu-radio-item value="${value}" ${attributes}>${value}</shadcn-dropdown-menu-radio-item>`;
const shortcut = (keys: string) => `<shadcn-dropdown-menu-shortcut>${keys}</shadcn-dropdown-menu-shortcut>`;
const separator = '<shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>';
const sub = (label: string, content: Markup, attributes = '') => `
  <shadcn-dropdown-menu-sub>
    <shadcn-dropdown-menu-sub-trigger ${attributes}>${label}</shadcn-dropdown-menu-sub-trigger>
    <shadcn-dropdown-menu-sub-content>${content}</shadcn-dropdown-menu-sub-content>
  </shadcn-dropdown-menu-sub>
`;

const threeItems = item('Profile') + item('Billing') + item('Sign out');
const nested =
  item('New') +
  sub('Share', item('Email') + sub('More', item('Fax') + item('Post')) + item('Message')) +
  item('Rename') +
  item('Archive') +
  item('Delete');

/** Room beside and below the trigger for two levels of submenu. */
const roomy = (markup: Markup, dir = 'ltr') =>
  `<div dir="${dir}" style="display: flex; padding: 40px ${dir === 'rtl' ? '420px 0 40px' : '40px 0 420px'}">
    <div style="margin-inline-start: 0">${markup}</div>
  </div>`;
const between = (markup: Markup) => `<button id="before">Before</button>${markup}<button id="after">After</button>`;

const trigger = (page: ParentNode) => get(page, 'shadcn-dropdown-menu-trigger shadcn-button');
const host = (page: ParentNode) => get<DropdownMenu>(page, 'shadcn-dropdown-menu');
const content = (page: ParentNode) => get<DropdownMenuContent>(page, 'shadcn-dropdown-menu-content');
const lastItem = (page: ParentNode) => get(page, 'shadcn-dropdown-menu-item:last-of-type');
const panel = (of: Element) => part(of, 'content');
const isShown = (of: Element) => panel(of).matches(':popover-open') && panel(of).dataset.state === 'open';

/** The element with `text`, by its own words and not those of a submenu in it. */
function named(page: ParentNode, text: string): HTMLElement {
  const all = page.querySelectorAll<HTMLElement>(
    [
      'shadcn-dropdown-menu-item',
      'shadcn-dropdown-menu-checkbox-item',
      'shadcn-dropdown-menu-radio-item',
      'shadcn-dropdown-menu-sub-trigger',
    ].join(),
  );
  const found = [...all].find((element) => element.textContent?.trim() === text);
  if (!found) throw new Error(`No item reads ${text}`);
  return found;
}

/** The submenu content that the sub trigger reading `label` opens. */
const submenu = (page: ParentNode, label: string) =>
  get(named(page, label).parentElement!, ':scope > shadcn-dropdown-menu-sub-content');
const subShown = (page: ParentNode, label: string) => isShown(submenu(page, label));

/** What has focus: an item by its text, a menu by `menu`, or the element's id or text. */
function focused(): string {
  const active = deepActiveElement();
  if (!active) return '';
  const owner = (active.getRootNode() as ShadowRoot).host;
  if (active.getAttribute('role')?.startsWith('menuitem')) return owner.textContent!.trim();
  if (active.getAttribute('role') === 'menu') return owner.localName.endsWith('sub-content') ? 'submenu' : 'menu';
  return active.id || active.getAttribute('aria-label') || active.localName;
}

/** Waits until the panel is placed and has stopped moving. */
async function arrived(of: Element): Promise<HTMLElement> {
  const surface = panel(of);
  await vi.waitFor(() => {
    expect(surface.matches(':popover-open')).toBe(true);
    expect(surface.checkVisibility({ visibilityProperty: true })).toBe(true);
    expect(surface.getAnimations()).toHaveLength(0);
  });
  return surface;
}

const reads = (name: string) => vi.waitFor(() => expect(focused()).toBe(name));

/** Opens from the keyboard and waits for the focus to arrive. */
async function openByKey(page: ParentNode, key = '{Enter}', first?: string): Promise<void> {
  trigger(page).focus();
  await press(key);
  await arrived(content(page));
  if (first) await reads(first);
  else await vi.waitFor(() => expect(hasFocusWithin(content(page))).toBe(true));
}

async function openByClick(page: ParentNode): Promise<void> {
  await click(trigger(page));
  await arrived(content(page));
  await reads('menu');
}

/** Events of `types` that reach `target`, as `[type, detail]`. */
function record(target: Element, ...types: string[]): [string, unknown][] {
  const seen: [string, unknown][] = [];
  for (const type of types) target.addEventListener(type, (event) => seen.push([type, (event as CustomEvent).detail]));
  return seen;
}

const middle = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const pointAt = async (element: Element) => {
  await movePointer(middle(element).x, middle(element).y);
  await settle();
};

const wide = () => screen.viewport(900, 700);

describe('shadcn-dropdown-menu', () => {
  test('its trigger is a single Tab stop', async () => {
    const page = await mount(`<button>Before</button>${menu(threeItems)}<button>After</button>`);
    const [before, after] = page.querySelectorAll<HTMLButtonElement>(':scope > button');
    before.focus();

    await press('{Tab}');
    expect(hasFocusWithin(get(page, 'shadcn-dropdown-menu-trigger'))).toBe(true);
    await press('{Tab}');

    expect(deepActiveElement()).toBe(after);
  });

  test('is not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${menu(threeItems)}</div>`);

    await click(trigger(page));

    expect(isHittable(lastItem(page))).toBe(true);
  });

  test('stays on screen when opened at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${menu(threeItems)}</div>`);

    await click(trigger(page));

    expect(lastItem(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  test('stays open while text is selected in an input inside it', async () => {
    const page = await mount(menu('<input aria-label="Filter" value="billing address" />'));
    const input = get<HTMLInputElement>(page, 'input');
    await click(trigger(page));
    expect(input.checkVisibility()).toBe(true);

    await userEvent.dblClick(input);
    await settle();

    expect(input.checkVisibility()).toBe(true);
    expect(input.selectionEnd).toBeGreaterThan(input.selectionStart!);
    expect(host(page).open).toBe(true);
  });

  test('right to left, lines the menu up with the right edge of its trigger', async () => {
    const page = await mount(`<div dir="rtl">${menu(threeItems)}</div>`);

    await click(trigger(page));
    const panel = get(get(page, 'shadcn-dropdown-menu-content').shadowRoot!, '[role="menu"]');

    const offset = panel.getBoundingClientRect().right - trigger(page).getBoundingClientRect().right;

    // Room for the opening animation, which scales the panel by a few pixels.
    expect(Math.abs(offset)).toBeLessThan(8);
  });
});

describe('opening from the trigger', () => {
  test.each([
    ['Enter', '{Enter}', 'Profile'],
    ['Space', ' ', 'Profile'],
    ['Down', '{ArrowDown}', 'Profile'],
    ['Up', '{ArrowUp}', 'Sign out'],
  ])('%s opens it with focus on %3$s', async (_, key, first) => {
    const page = await mount(menu(threeItems));

    await openByKey(page, key, first);

    expect(host(page).open).toBe(true);
  });

  test('a press opens it with focus on the menu and no item highlighted', async () => {
    const page = await mount(menu(threeItems));

    await openByClick(page);

    const resting = getComputedStyle(part(named(page, 'Billing'), 'item')).backgroundColor;
    for (const name of ['Profile', 'Billing', 'Sign out']) {
      expect(getComputedStyle(part(named(page, name), 'item')).backgroundColor).toBe(resting);
    }
    await press('{ArrowDown}');
    expect(focused()).toBe('Profile');
  });

  test('from the menu itself Up goes to the last item', async () => {
    const page = await mount(menu(threeItems));
    await openByClick(page);

    await press('{ArrowUp}');

    expect(focused()).toBe('Sign out');
  });

  test('a script opens it with focus on the menu', async () => {
    const page = await mount(menu(threeItems));

    host(page).open = true;
    await arrived(content(page));

    await reads('menu');
  });

  test('a press on the trigger again closes it and leaves focus there', async () => {
    const page = await mount(menu(threeItems));
    await openByClick(page);

    await click(trigger(page));

    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
  });

  test('text alone makes the trigger the button, with the arrow keys', async () => {
    const page = await mount(menu(threeItems).replace('<shadcn-button>Options</shadcn-button>', 'Options'));
    const element = get(page, 'shadcn-dropdown-menu-trigger');
    element.focus();

    await press('{ArrowUp}');
    await reads('Sign out');
    await press('{Escape}');
    expect(deepActiveElement()).toBe(element);
    await press('{Enter}');

    await reads('Profile');
  });

  test('on a menu that is open already, Down and Up on the trigger move into it', async () => {
    const page = await mount(menu(threeItems));
    host(page).open = true;
    await arrived(content(page));
    trigger(page).focus();

    await press('{ArrowUp}');

    expect(focused()).toBe('Sign out');
    expect(host(page).open).toBe(true);
  });

  test('closed again, the trigger says so', async () => {
    const page = await mount(menu(threeItems));
    await openByKey(page);

    await press('{Escape}');

    const button = part(trigger(page), 'button');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    // Firefox and WebKit leave a false state out.
    const node = (await accessibleNodes(page)).find((each) => each.role === 'button');
    expect(node!.expanded ?? false).toBe(false);
  });

  test('a disabled trigger does not open', async () => {
    const page = await mount(menu(threeItems).replace('<shadcn-button>', '<shadcn-button disabled>'));
    const element = get(page, 'shadcn-dropdown-menu-trigger');

    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await userEvent.click(trigger(page), { force: true });
    await settle();

    expect(host(page).open).toBe(false);
  });
});

describe('keys in the menu', () => {
  test('Down and Up move and go round, Home and End jump', async () => {
    const page = await mount(menu(threeItems));
    await openByKey(page, '{Enter}', 'Profile');

    const seen: string[] = [];
    for (const key of ['{ArrowDown}', '{ArrowDown}', '{ArrowDown}', '{ArrowUp}', '{Home}', '{End}']) {
      await press(key);
      seen.push(focused());
    }

    expect(seen).toEqual(['Billing', 'Sign out', 'Profile', 'Sign out', 'Profile', 'Sign out']);
  });

  test.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s chooses the item, closes the menu and returns focus', async (_, key) => {
    const page = await mount(menu(threeItems));
    const seen = record(named(page, 'Profile'), 'dropdown-menu-select', 'click');
    await openByKey(page, '{Enter}', 'Profile');

    await press(key);

    expect(seen.map(([type]) => type)).toEqual(['dropdown-menu-select', 'click']);
    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    await vi.waitFor(() => expect(panel(content(page)).matches(':popover-open')).toBe(false));
    expect(host(page).open).toBe(false);
  });

  test('keys with a modifier are left to the browser', async () => {
    const page = await mount(menu(threeItems));
    await openByKey(page, '{Enter}', 'Profile');

    await press('{Control>}{ArrowDown}{/Control}');
    await press('{Alt>}b{/Alt}');

    expect(focused()).toBe('Profile');
  });

  test('skips items that are not shown', async () => {
    const page = await mount(menu(item('One') + item('Two', 'hidden') + item('Three')));
    await openByKey(page, '{Enter}', 'One');

    await press('{ArrowDown}');

    expect(focused()).toBe('Three');
  });
});

describe('type to find', () => {
  const words = [
    item('Profile'),
    item('Preferences'),
    item('Print'),
    item('Paste'),
    item('New tab'),
    item('New window'),
    item(`${shortcut('⌘K')}<svg aria-hidden="true"><title>Bin</title></svg>Delete`),
  ].join('');

  async function opened() {
    const page = await mount(menu(words));
    await openByKey(page, '{Enter}', 'Profile');
    return page;
  }

  test('several letters match the start of the text', async () => {
    await opened();

    await press('pri');

    expect(focused()).toBe('Print');
  });

  test('one letter again and again goes through the items that start with it', async () => {
    await opened();

    const seen: string[] = [];
    for (let time = 0; time < 4; time += 1) {
      await press('p');
      seen.push(focused());
    }

    expect(seen).toEqual(['Preferences', 'Print', 'Paste', 'Profile']);
  });

  test('a space is part of a word being typed, and chooses nothing', async () => {
    const page = await opened();
    const seen = record(page, 'dropdown-menu-select');

    await press('new w');

    expect(focused()).toBe('New window');
    expect(seen).toEqual([]);
    expect(host(page).open).toBe(true);
  });

  test('a word starts again after a pause, and Space chooses again', async () => {
    const page = await opened();
    await press('pr');
    // Nothing on the page shows that the word has ended; only time does.
    await new Promise((resolve) => setTimeout(resolve, 800));

    await press('n');
    expect(focused()).toBe('New tab');
    await new Promise((resolve) => setTimeout(resolve, 800));
    await press(' ');

    expect(host(page).open).toBe(false);
  });

  test('does not read shortcuts or icons', async () => {
    await opened();

    await press('d');

    expect(focused()).toContain('Delete');
  });

  test('reads an aria-label instead of the text', async () => {
    const page = await mount(menu(item('One') + item('✎', 'aria-label="Rename"')));
    await openByKey(page, '{Enter}', 'One');

    await press('r');

    expect(focused()).toBe('✎');
  });
});

describe('a disabled item', () => {
  const items = item('One') + item('Two', 'disabled') + item('Three');

  test('can be reached with the arrows but not chosen by key', async () => {
    const page = await mount(menu(items));
    const seen = record(named(page, 'Two'), 'dropdown-menu-select', 'select', 'click');
    await openByKey(page, '{Enter}', 'One');

    await press('{ArrowDown}');
    expect(focused()).toBe('Two');
    await press('{Enter}');
    await press(' ');

    expect(seen).toEqual([]);
    expect(host(page).open).toBe(true);
  });

  test('cannot be chosen by pointer', async () => {
    const page = await mount(menu(items));
    const seen = record(named(page, 'Two'), 'dropdown-menu-select', 'select', 'click');
    await openByClick(page);

    await userEvent.click(named(page, 'Two'), { force: true });
    await settle();

    expect(seen).toEqual([]);
    expect(host(page).open).toBe(true);
  });

  test('cannot be chosen by a script', async () => {
    const page = await mount(menu(items + checkbox('Four', 'disabled')));
    await openByClick(page);
    const seen = record(page, 'dropdown-menu-select', 'select', 'click', 'dropdown-menu-checked-change');

    named(page, 'Two').click();
    named(page, 'Four').click();
    await settle();

    expect(seen).toEqual([]);
    expect((named(page, 'Four') as DropdownMenuCheckboxItem).checked).toBe(false);
    expect(host(page).open).toBe(true);
  });

  test('a disabled sub trigger opens nothing', async () => {
    const page = await mount(roomy(menu(item('One') + sub('Share', item('Email'), 'disabled'))));
    await wide();
    await openByKey(page, '{Enter}', 'One');
    await press('{ArrowDown}');

    await press('{ArrowRight}');
    await press('{Enter}');
    named(page, 'Share').click();
    await pointAt(named(page, 'One'));
    await pointAt(named(page, 'Share'));
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(subShown(page, 'Share')).toBe(false);
  });
});

describe('submenus from the keyboard', () => {
  async function onShare(dir = 'ltr') {
    await wide();
    const page = await mount(roomy(menu(nested), dir));
    await openByKey(page, '{Enter}', 'New');
    await press('{ArrowDown}');
    expect(focused()).toBe('Share');
    return page;
  }

  test.each([
    ['the arrow towards inline end', '{ArrowRight}'],
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s opens it at its first item', async (_, key) => {
    const page = await onShare();

    await press(key);

    await reads('Email');
    expect(subShown(page, 'Share')).toBe(true);
    expect(host(page).open).toBe(true);
  });

  test('the arrow towards inline start closes it and returns to its trigger', async () => {
    const page = await onShare();
    await press('{ArrowRight}');
    await reads('Email');

    await press('{ArrowLeft}');

    await reads('Share');
    await vi.waitFor(() => expect(subShown(page, 'Share')).toBe(false));
    expect(host(page).open).toBe(true);
  });

  test('goes two levels deep, and Home, End and typing stay in the menu with focus', async () => {
    const page = await onShare();
    await press('{ArrowRight}');
    await reads('Email');
    await press('{ArrowDown}');
    await press('{ArrowRight}');
    await reads('Fax');

    await press('{End}');
    expect(focused()).toBe('Post');
    await press('{ArrowDown}');
    expect(focused()).toBe('Fax');
    await press('p');
    expect(focused()).toBe('Post');
    expect([subShown(page, 'Share'), subShown(page, 'More')]).toEqual([true, true]);
    await press('{ArrowLeft}');

    await reads('More');
  });

  test('moving on to another item closes it', async () => {
    const page = await onShare();
    await press('{Enter}');
    await reads('Email');
    await press('{ArrowLeft}');
    await reads('Share');
    await press('{ArrowRight}');
    await reads('Email');
    named(page, 'Rename').focus();

    await vi.waitFor(() => expect(subShown(page, 'Share')).toBe(false));
  });

  test('the arrows do nothing where there is no submenu to open or leave', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByKey(page, '{Enter}', 'New');

    await press('{ArrowRight}');
    await press('{ArrowLeft}');

    expect(focused()).toBe('New');
    expect(host(page).open).toBe(true);
  });

  test('right to left, the arrows swap', async () => {
    const page = await onShare('rtl');

    await press('{ArrowRight}');
    expect(subShown(page, 'Share')).toBe(false);
    await press('{ArrowLeft}');
    await reads('Email');
    await press('{ArrowRight}');

    await reads('Share');
  });

  test('a script cannot open a submenu of a closed menu', async () => {
    await wide();
    const page = await mount(
      `<shadcn-dialog open><shadcn-dialog-content>${menu(nested)}</shadcn-dialog-content></shadcn-dialog>`,
    );
    const submenuRoot = get<DropdownMenuSub>(page, 'shadcn-dropdown-menu-sub');

    submenuRoot.open = true;
    await settle();
    await press('{Escape}');

    expect(submenuRoot.open).toBe(false);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('markup that opens the menu and a submenu shows both', async () => {
    await wide();
    const page = await mount(
      roomy(menu(nested.replace('<shadcn-dropdown-menu-sub>', '<shadcn-dropdown-menu-sub open>'), 'open')),
    );

    await arrived(content(page));
    await arrived(submenu(page, 'Share'));

    expect(isHittable(named(page, 'Email'))).toBe(true);
  });

  test('Escape closes only the top menu', async () => {
    const page = await onShare();
    await press('{ArrowRight}');
    await reads('Email');
    await press('{ArrowDown}');
    await press('{ArrowRight}');
    await reads('Fax');

    await press('{Escape}');
    await reads('More');
    expect([host(page).open, subShown(page, 'Share')]).toEqual([true, true]);
    await press('{Escape}');
    await reads('Share');
    expect(host(page).open).toBe(true);
    await press('{Escape}');

    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
  });
});

describe('leaving the menu', () => {
  test.each([
    ['Tab', '{Tab}', 'after'],
    ['Shift+Tab', '{Shift>}{Tab}{/Shift}', 'before'],
  ])('%s closes the whole menu and focus moves on from the trigger', async (_, key, next) => {
    await wide();
    const page = await mount(between(menu(nested)));
    const seen = record(page, 'dropdown-menu-open-change');
    await openByKey(page, '{Enter}', 'New');
    await press('{ArrowDown}');
    await press('{ArrowRight}');
    await reads('Email');

    await press(key);

    expect(focused()).toBe(next);
    expect(host(page).open).toBe(false);
    await vi.waitFor(() => expect(panel(submenu(page, 'Share')).matches(':popover-open')).toBe(false));
    expect(focused()).toBe(next);
    expect(seen[seen.length - 1][1]).toEqual({ open: false, reason: 'focus-out' });
  });

  test('Tab does not stop on a control inside the closing menu', async () => {
    const page = await mount(between(menu(item('One') + '<input aria-label="Filter" /><button>Apply</button>')));
    await openByKey(page, '{ArrowDown}', 'One');

    await press('{Tab}');

    expect(focused()).toBe('after');
    expect(host(page).open).toBe(false);
  });

  test('a menu that is fading out takes no focus', async () => {
    const page = await mount(menu(item('One') + '<input aria-label="Filter" />'));
    await openByKey(page, '{ArrowDown}', 'One');
    await arrived(content(page));

    host(page).open = false;
    await host(page).updateComplete;
    await content(page).updateComplete;
    expect(panel(content(page)).matches(':popover-open')).toBe(true);
    get(page, 'input').focus();

    expect(deepActiveElement()).not.toBe(get(page, 'input'));
  });

  test('a refused Tab keeps the menu and the focus', async () => {
    const page = await mount(between(menu(threeItems)));
    await openByKey(page, '{Enter}', 'Profile');
    page.addEventListener('dropdown-menu-open-change', (event) => event.preventDefault());

    await press('{Tab}');

    expect(focused()).toBe('Profile');
    expect(host(page).open).toBe(true);
  });

  test('Escape returns focus to the trigger', async () => {
    const page = await mount(menu(threeItems));
    await openByClick(page);

    await press('{Escape}');

    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
  });

  test('a press on another control closes it and does not take focus back', async () => {
    const page = await mount(between(menu(threeItems)));
    await openByClick(page);

    await click(get(page, '#after'));

    expect(host(page).open).toBe(false);
    // WebKit does not focus a button on click; it must not go to the trigger either.
    expect(hasFocusWithin(trigger(page))).toBe(false);
  });

  test('a press outside closes a submenu and the menu', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByKey(page, '{Enter}', 'New');
    await press('{ArrowDown}');
    await press('{ArrowRight}');
    await reads('Email');

    await userEvent.click(document.body, { position: { x: 5, y: 600 } });
    await settle();

    expect(host(page).open).toBe(false);
    await vi.waitFor(() => expect(panel(submenu(page, 'Share')).matches(':popover-open')).toBe(false));
  });

  test('focus moved elsewhere by a script closes it', async () => {
    const page = await mount(between(menu(threeItems)));
    await openByClick(page);

    get(page, '#after').focus();
    await settle();

    expect(host(page).open).toBe(false);
    expect(focused()).toBe('after');
  });

  test('closed by a script, returns the focus it held', async () => {
    const page = await mount(menu(threeItems));
    await openByKey(page, '{Enter}', 'Profile');

    host(page).open = false;
    await settle();

    expect(hasFocusWithin(trigger(page))).toBe(true);
  });
});

describe('a text field in the menu', () => {
  const filterable = '<input aria-label="Filter" />' + item('Apple') + item('Banana');
  const input = (page: ParentNode) => get<HTMLInputElement>(page, 'input');

  async function inField(markup = filterable) {
    const page = await mount(menu(markup));
    await openByKey(page);
    input(page).focus();
    return page;
  }

  test('keeps the keys typed in it', async () => {
    const page = await inField();
    const seen = record(page, 'dropdown-menu-select');

    await press('ab c');
    await press('{Home}{Delete}{End}{ArrowLeft}{ArrowRight}{Enter}');

    expect(input(page).value).toBe('b c');
    expect(deepActiveElement()).toBe(input(page));
    expect(host(page).open).toBe(true);
    expect(seen).toEqual([]);
  });

  test('gets the focus when it has autofocus', async () => {
    const page = await mount(menu('<input aria-label="Filter" autofocus />' + item('Apple')));

    await openByClick(page).catch(() => {});

    await vi.waitFor(() => expect(deepActiveElement()).toBe(input(page)));
  });

  test('Up and Down leave a single-line field, and reach it again', async () => {
    const page = await inField();

    await press('{ArrowDown}');
    expect(focused()).toBe('Apple');
    await press('{ArrowUp}');
    expect(deepActiveElement()).toBe(input(page));
    await press('{ArrowUp}');

    expect(focused()).toBe('Banana');
  });

  test('a field of several lines keeps Up and Down', async () => {
    const page = await mount(menu('<textarea aria-label="Note">one\ntwo</textarea>' + item('Apple')));
    await openByKey(page);
    const field = get<HTMLTextAreaElement>(page, 'textarea');
    field.focus();

    await press('{ArrowDown}{ArrowUp}');

    expect(deepActiveElement()).toBe(field);
  });

  test.each([
    ['Escape', '{Escape}'],
    ['Tab', '{Tab}'],
  ])('%s still closes the menu', async (_, key) => {
    const page = await inField();

    await press(key);

    expect(host(page).open).toBe(false);
  });

  test('the pointer does not take focus from it, and still highlights', async () => {
    const page = await inField();
    const resting = getComputedStyle(part(named(page, 'Banana'), 'item')).backgroundColor;

    await pointAt(named(page, 'Apple'));

    expect(deepActiveElement()).toBe(input(page));
    await vi.waitFor(() =>
      expect(getComputedStyle(part(named(page, 'Apple'), 'item')).backgroundColor).not.toBe(resting),
    );
  });

  test('other controls keep the keys they use', async () => {
    const page = await mount(
      menu(`<input type="range" aria-label="Volume" min="0" max="10" value="5" />${item('Apple')}`),
    );
    await openByKey(page);
    const range = input(page);
    range.focus();

    await press('{ArrowUp}{ArrowRight}');
    expect(range.value).toBe('7');
    await press('{ArrowDown}');
    expect(range.value).toBe('6');
    await press('{End}');

    expect(range.value).toBe('10');
    expect(deepActiveElement()).toBe(range);
  });

  test('a shadcn-input keeps its keys and is reached by the arrows', async () => {
    const page = await mount(menu('<shadcn-input aria-label="Filter"></shadcn-input>' + item('Apple')));
    await openByKey(page, '{ArrowUp}', 'Apple');
    const field = part<HTMLInputElement>(get(page, 'shadcn-input'), 'input');

    await press('{ArrowUp}');
    await press('a');

    expect(deepActiveElement()).toBe(field);
    expect(field.value).toBe('a');
  });

  test('items it hides are passed over', async () => {
    const page = await inField();
    input(page).addEventListener('input', () => {
      named(page, 'Apple').hidden = !'apple'.includes(input(page).value);
    });

    await press('n');
    await press('{ArrowDown}');

    expect(focused()).toBe('Banana');
  });
});

describe('items that change while open', () => {
  test('one added is reached by the arrows and by typing', async () => {
    const page = await mount(menu(item('One')));
    await openByKey(page, '{Enter}', 'One');

    content(page).insertAdjacentHTML('beforeend', item('Two'));
    await settle();
    await press('{ArrowDown}');
    expect(focused()).toBe('Two');
    await press('{Home}');
    await press('t');

    expect(focused()).toBe('Two');
  });

  test('when the focused one is removed, focus stays in the menu', async () => {
    const page = await mount(menu(threeItems));
    page.addEventListener('dropdown-menu-select', (event) => {
      event.preventDefault();
      (event.target as Element).remove();
    });
    await openByKey(page, '{Enter}', 'Profile');

    await press('{Enter}');
    await reads('menu');
    await press('{ArrowDown}');

    expect(focused()).toBe('Billing');
  });
});

describe('the pointer', () => {
  async function opened(markup = nested) {
    await wide();
    const page = await mount(roomy(menu(markup)));
    await openByClick(page);
    return page;
  }

  /** Opens the Share submenu by resting on its trigger. */
  async function hovered() {
    const page = await opened();
    await pointAt(named(page, 'Share'));
    await arrived(submenu(page, 'Share'));
    return page;
  }

  test('moves focus with it, and leaving the menu clears it', async () => {
    const page = await opened(threeItems);

    await pointAt(named(page, 'Billing'));
    expect(focused()).toBe('Billing');
    await movePointer(600, 500);
    await reads('menu');
  });

  test('over a disabled item or a separator, no item has focus', async () => {
    const page = await opened(item('One') + separator + item('Two', 'disabled'));
    await pointAt(named(page, 'One'));

    await pointAt(named(page, 'Two'));

    expect(focused()).toBe('menu');
  });

  test('resting on a sub trigger opens the submenu and leaves focus on it', async () => {
    const page = await hovered();

    expect(focused()).toBe('Share');
    expect(host(page).open).toBe(true);
  });

  test('passing over a sub trigger opens nothing', async () => {
    const page = await opened();
    const [over, beyond] = [middle(named(page, 'Share')), middle(named(page, 'Rename'))];

    // Without a wait between them, which could outlast the hover delay.
    await movePointer(over.x, over.y);
    await movePointer(beyond.x, beyond.y);
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(subShown(page, 'Share')).toBe(false);
  });

  test('moving to another item closes the submenu', async () => {
    const page = await hovered();

    await pointAt(named(page, 'Delete'));

    expect(focused()).toBe('Delete');
    await vi.waitFor(() => expect(subShown(page, 'Share')).toBe(false));
  });

  test('keeps the submenu open while it heads for it across other items', async () => {
    const page = await hovered();
    const share = named(page, 'Share').parentElement!;
    const changes: Event[] = [];
    // The way there also crosses More, which may open and close meanwhile.
    share.addEventListener('dropdown-menu-sub-open-change', (event) => {
      if (event.target === share) changes.push(event);
    });
    const from = middle(named(page, 'Share'));
    const to = middle(named(page, 'Message'));
    let crossed = 0;

    for (let step = 1; step <= 12; step += 1) {
      const x = from.x + ((to.x - from.x) * step) / 12;
      const y = from.y + ((to.y - from.y) * step) / 12;
      const under = named(page, 'Rename').getBoundingClientRect();
      if (x < under.right && y > under.top && y < under.bottom) crossed += 1;
      await movePointer(x, y);
      await settle();
      expect(subShown(page, 'Share')).toBe(true);
    }

    expect(crossed).toBeGreaterThan(0);
    await reads('Message');
    expect(changes).toEqual([]);
  });

  test('resting on another item on the way closes it after a moment', async () => {
    const page = await hovered();
    const from = middle(named(page, 'Share'));
    const edge = panel(submenu(page, 'Share')).getBoundingClientRect();
    const under = middle(named(page, 'Rename'));

    await movePointer(from.x, from.y);
    await movePointer(from.x + (edge.left - from.x) * 0.6, under.y);
    await settle();
    expect(subShown(page, 'Share')).toBe(true);

    await vi.waitFor(() => expect(subShown(page, 'Share')).toBe(false));
    expect(focused()).toBe('Rename');
  });

  test('after it opened by hover, the arrow goes into the submenu and Escape closes only it', async () => {
    const page = await hovered();

    await press('{ArrowRight}');
    await reads('Email');
    await press('{Escape}');
    await reads('Share');
    await press('{Escape}');

    expect(host(page).open).toBe(false);
  });

  test('after it opened by hover, moving on with the keys closes it', async () => {
    const page = await hovered();

    await press('{ArrowDown}');

    expect(focused()).toBe('Rename');
    await vi.waitFor(() => expect(subShown(page, 'Share')).toBe(false));
  });

  test('goes two levels deep', async () => {
    const page = await hovered();
    await pointAt(named(page, 'Email'));
    await pointAt(named(page, 'More'));
    await arrived(submenu(page, 'More'));

    await pointAt(named(page, 'Fax'));

    expect(focused()).toBe('Fax');
    expect([subShown(page, 'Share'), subShown(page, 'More')]).toEqual([true, true]);
  });

  test('leaving the menus keeps the submenu open and clears the highlight', async () => {
    const page = await hovered();
    await pointAt(named(page, 'Email'));

    await movePointer(800, 650);
    await reads('submenu');

    expect(subShown(page, 'Share')).toBe(true);
  });

  test('a press on a sub trigger opens it at once, and another press keeps it open', async () => {
    const page = await opened();

    await userEvent.click(named(page, 'Share'));
    await settle();
    expect(subShown(page, 'Share')).toBe(true);
    await userEvent.click(named(page, 'Share'));
    await settle();

    expect(subShown(page, 'Share')).toBe(true);
    expect(focused()).toBe('Share');
  });

  test('a press on an item of a submenu chooses it and closes everything', async () => {
    const page = await hovered();
    const seen = record(page, 'dropdown-menu-select', 'dropdown-menu-open-change', 'dropdown-menu-sub-open-change');

    await userEvent.click(named(page, 'Email'));
    await settle();

    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    await vi.waitFor(() => expect(panel(submenu(page, 'Share')).matches(':popover-open')).toBe(false));
    expect(seen).toEqual([
      ['dropdown-menu-select', null],
      ['dropdown-menu-open-change', { open: false, reason: 'item-press' }],
      ['dropdown-menu-sub-open-change', { open: false, reason: 'item-press' }],
    ]);
  });

  test('says trigger-hover when it opens a submenu', async () => {
    const page = await opened();
    const seen = record(page, 'dropdown-menu-sub-open-change');

    await pointAt(named(page, 'Share'));
    await arrived(submenu(page, 'Share'));

    expect(seen).toEqual([['dropdown-menu-sub-open-change', { open: true, reason: 'trigger-hover' }]]);
  });
});

describe('touch', () => {
  test.runIf(server.browser === 'chromium')('a tap opens a submenu and a tap chooses in it', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    const seen = record(page, 'dropdown-menu-select');
    await tap(trigger(page));
    await arrived(content(page));

    await tap(named(page, 'Share'));
    await arrived(submenu(page, 'Share'));
    expect(host(page).open).toBe(true);
    await tap(named(page, 'Email'));

    expect(seen).toHaveLength(1);
    expect(host(page).open).toBe(false);
  });

  /** A finger on the item reading `text`, `dy` pixels from its middle. */
  function touch(page: Element, text: string, type: string, dy = 0): void {
    const item = part(named(page, text), 'item');
    const box = item.getBoundingClientRect();
    finger(item, type, box.x + box.width / 2, box.y + box.height / 2 + dy);
  }

  test('an item lights up under a finger, and stays so while it lifts to choose', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByClick(page);
    expect(focused()).toBe('menu');

    touch(page, 'Rename', 'pointerdown');
    expect(focused()).toBe('Rename');
    touch(page, 'Rename', 'pointermove', 3);
    touch(page, 'Rename', 'pointerup', 3);

    expect(focused()).toBe('Rename');
  });

  test('it goes out when the finger scrolls or slides off', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByClick(page);

    touch(page, 'Rename', 'pointerdown');
    touch(page, 'Rename', 'pointercancel');
    expect(focused()).toBe('menu');

    touch(page, 'Rename', 'pointerdown');
    touch(page, 'Rename', 'pointermove', 40);
    expect(focused()).toBe('menu');
    expect(host(page).open).toBe(true);
  });

  test('an item of a submenu lights up, and its parent stays open', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByClick(page);
    await pointAt(named(page, 'Share'));
    await arrived(submenu(page, 'Share'));

    touch(page, 'Email', 'pointerdown');

    expect(focused()).toBe('Email');
    expect(subShown(page, 'Share')).toBe(true);
  });

  test('a finger on an item takes no focus from a text field', async () => {
    await wide();
    const page = await mount(roomy(menu(`<input aria-label="Filter">${threeItems}`)));
    await openByClick(page);
    get(page, 'input').focus();

    touch(page, 'Billing', 'pointerdown');

    expect(focused()).toBe('Filter');
  });

  test('a finger moving or lifting is not a hover', async () => {
    await wide();
    const page = await mount(roomy(menu(nested)));
    await openByClick(page);
    const touched = { pointerType: 'touch', bubbles: true, composed: true };

    part(named(page, 'Share'), 'item').dispatchEvent(new PointerEvent('pointermove', touched));
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(subShown(page, 'Share')).toBe(false);
    named(page, 'Rename').focus();
    content(page).dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'touch' }));

    expect(focused()).toBe('Rename');
  });
});

describe('a choice', () => {
  test('preventDefault on select keeps the menu open', async () => {
    const page = await mount(menu(threeItems));
    page.addEventListener('dropdown-menu-select', (event) => event.preventDefault());
    await openByKey(page, '{Enter}', 'Profile');

    await press('{Enter}');

    expect(host(page).open).toBe(true);
    expect(focused()).toBe('Profile');
  });

  test('close-on-click="false" keeps the menu open', async () => {
    const page = await mount(menu(item('Zoom in', 'close-on-click="false"')));
    await openByKey(page, '{Enter}', 'Zoom in');

    await press('{Enter}');

    expect(host(page).open).toBe(true);
  });

  test('a checkbox item says what it will be, changes and keeps the menu open', async () => {
    const page = await mount(menu(checkbox('Status bar', 'checked')));
    const box = named(page, 'Status bar') as DropdownMenuCheckboxItem;
    const seen = record(page, 'dropdown-menu-checked-change', 'dropdown-menu-select');
    const old = record(box, 'change');
    await openByKey(page, '{Enter}', 'Status bar');

    await press('{Enter}');

    expect(seen).toEqual([
      ['dropdown-menu-checked-change', { checked: false }],
      ['dropdown-menu-select', null],
    ]);
    expect(old).toEqual([['change', { checked: false }]]);
    expect(box.checked).toBe(false);
    expect(host(page).open).toBe(true);
  });

  test('preventDefault on checked-change keeps the check', async () => {
    const page = await mount(menu(checkbox('Status bar')));
    const box = named(page, 'Status bar') as DropdownMenuCheckboxItem;
    const old = record(box, 'change');
    page.addEventListener('dropdown-menu-checked-change', (event) => event.preventDefault());
    await openByKey(page, '{Enter}', 'Status bar');

    await press(' ');

    expect(box.checked).toBe(false);
    expect(old).toEqual([]);
  });

  test('a radio group changes to the chosen value, and can refuse', async () => {
    const page = await mount(
      menu(`<shadcn-dropdown-menu-radio-group value="top">${radio('top')}${radio('bottom')}</shadcn-dropdown-menu-radio-group>`),
    );
    const group = get<DropdownMenuRadioGroup>(page, 'shadcn-dropdown-menu-radio-group');
    const seen = record(page, 'dropdown-menu-value-change');
    await openByKey(page, '{Enter}', 'top');
    const checked = async () =>
      (await accessibleNodes(page)).filter((node) => node.role === 'menuitemradio').map((node) => node.checked === true || node.checked === 'true');

    await press('{Enter}');
    expect(seen).toEqual([]);
    await press('{ArrowDown}');
    await press('{Enter}');
    expect(group.value).toBe('bottom');
    expect(await checked()).toEqual([false, true]);
    expect(host(page).open).toBe(true);

    page.addEventListener('dropdown-menu-value-change', (event) => event.preventDefault());
    await press('{ArrowUp}');
    await press('{Enter}');
    expect(group.value).toBe('bottom');
    expect(seen.map(([, detail]) => detail)).toEqual([{ value: 'bottom' }, { value: 'top' }]);

    group.value = 'top';
    await settle();
    expect(await checked()).toEqual([true, false]);
  });

  test.each([
    ['checkbox', checkbox('Check', 'close-on-click')],
    ['radio', `<shadcn-dropdown-menu-radio-group>${radio('Check', 'close-on-click')}</shadcn-dropdown-menu-radio-group>`],
  ])('close-on-click closes the menu from a %s item', async (_, markup) => {
    const page = await mount(menu(markup));
    await openByKey(page, '{Enter}', 'Check');

    await press('{Enter}');

    expect(host(page).open).toBe(false);
  });

  test('a dialog opened by an item returns focus to the menu trigger', async () => {
    const page = await mount(
      menu(item('Delete')) +
        `<shadcn-dialog><shadcn-dialog-content><shadcn-dialog-title>Sure?</shadcn-dialog-title></shadcn-dialog-content></shadcn-dialog>`,
    );
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    named(page, 'Delete').addEventListener('dropdown-menu-select', () => (dialog.open = true));
    await openByKey(page, '{Enter}', 'Delete');

    await press('{Enter}');
    await vi.waitFor(() => expect(hasFocusWithin(dialog)).toBe(true));
    await press('{Escape}');

    expect(dialog.open).toBe(false);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
  });
});

describe('a link item', () => {
  const link = item('Docs', 'href="#docs"');
  const element = (page: ParentNode) => part<HTMLAnchorElement>(named(page, 'Docs'), 'item');
  const reset = () => history.replaceState(null, '', location.pathname + location.search);

  test('is a real link with the menuitem role', async () => {
    const page = await mount(menu(item('Docs', 'href="#docs" target="_blank" rel="noreferrer" download="a.txt"')));
    await openByClick(page);

    const anchor = element(page);
    expect(anchor).toBeInstanceOf(HTMLAnchorElement);
    expect([anchor.target, anchor.rel, anchor.download]).toEqual(['_blank', 'noreferrer', 'a.txt']);
    expect(await accessibleNames(page, 'menuitem')).toEqual(['Docs']);
  });

  test.each([
    ['a press', () => userEvent.click(named(document.body, 'Docs'))],
    ['Enter', () => press('{ArrowDown}{Enter}')],
    ['Space', () => press('{ArrowDown} ')],
  ])('%s follows it and closes the menu', async (_, follow) => {
    reset();
    const page = await mount(menu(link));
    const seen = record(page, 'dropdown-menu-select');
    await openByClick(page);

    await follow();
    await settle();

    await vi.waitFor(() => expect(location.hash).toBe('#docs'));
    expect(seen).toHaveLength(1);
    expect(host(page).open).toBe(false);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    reset();
  });

  test('a middle press is the browser’s: the page stays and so does the menu', async () => {
    reset();
    const page = await mount(menu(item('Docs', 'href="about:blank"')));
    const seen = record(page, 'dropdown-menu-select');
    await openByClick(page);

    await userEvent.click(named(page, 'Docs'), { button: 'middle' });
    await settle();

    expect(seen).toEqual([]);
    expect(host(page).open).toBe(true);
    expect(location.hash).toBe('');
  });

  test('a disabled one has no address', async () => {
    reset();
    const page = await mount(menu(item('Docs', 'href="#docs" disabled')));
    await openByKey(page, '{Enter}', 'Docs');

    await press('{Enter}');
    named(page, 'Docs').click();
    await settle();

    expect(element(page).hasAttribute('href')).toBe(false);
    expect(location.hash).toBe('');
  });
});

describe('the open-change event', () => {
  test('says why, can refuse, and is silent for a script', async () => {
    const page = await mount(between(menu(threeItems)));
    const seen: OpenChangeDetail[] = [];
    let refuse = false;
    page.addEventListener('dropdown-menu-open-change', (event) => {
      seen.push((event as CustomEvent<OpenChangeDetail>).detail);
      if (refuse) event.preventDefault();
    });

    await openByClick(page);
    await press('{Escape}');
    await openByClick(page);
    await click(get(page, '#after'));
    await openByClick(page);
    await click(trigger(page));
    expect(seen.map((detail) => detail.reason)).toEqual([
      'trigger-press',
      'escape-key',
      'trigger-press',
      'outside-press',
      'trigger-press',
      'trigger-press',
    ]);

    host(page).open = true;
    await arrived(content(page));
    host(page).open = false;
    await settle();
    expect(seen).toHaveLength(6);

    refuse = true;
    await click(trigger(page));
    expect(host(page).open).toBe(false);
  });
});

describe('the API of earlier versions', () => {
  test('select still bubbles from an item', async () => {
    const page = await mount(menu(threeItems));
    const seen = record(page, 'select');
    await openByKey(page, '{Enter}', 'Profile');

    await press('{Enter}');

    expect(seen).toHaveLength(1);
  });

  test('a native select event from a text field does not close it', async () => {
    const page = await mount(menu('<input aria-label="Filter" value="abc" />'));
    await openByKey(page);
    const input = get<HTMLInputElement>(page, 'input');

    input.focus();
    input.select();
    await settle();

    expect(host(page).open).toBe(true);
  });

  test('a shortcut in the shortcut slot shows at the end and is not typed for', async () => {
    const page = await mount(menu(item('New tab <span slot="shortcut">⌘T</span>') + item('Print')));
    await openByClick(page);
    const item1 = named(page, 'New tab ⌘T');
    const keys = get(item1, '[slot="shortcut"]').getBoundingClientRect();

    expect(part(item1, 'item').getBoundingClientRect().right - keys.right).toBeCloseTo(6, 0);
    expect(await accessibleNames(page, 'menuitem')).toEqual(['New tab ⌘T', 'Print']);
  });

  test('open on the content opens and closes the menu', async () => {
    const page = await mount(menu(threeItems, '', 'open'));
    await arrived(content(page));
    expect(host(page).open).toBe(true);

    content(page).open = false;
    await settle();
    expect(host(page).open).toBe(false);
    content(page).setAttribute('open', '');
    await settle();

    expect(host(page).open).toBe(true);
    expect(content(page).open).toBe(true);
  });
});

describe('names and states', () => {
  const everything = [
    '<shadcn-dropdown-menu-group><shadcn-dropdown-menu-label>Account</shadcn-dropdown-menu-label>',
    item(`Profile ${shortcut('⌘P')}`),
    item('Billing', 'disabled'),
    '</shadcn-dropdown-menu-group>',
    separator,
    checkbox('Status bar', 'checked'),
    checkbox('Panel'),
    '<shadcn-dropdown-menu-radio-group value="top"><shadcn-dropdown-menu-label>Position</shadcn-dropdown-menu-label>',
    radio('top'),
    radio('bottom'),
    '</shadcn-dropdown-menu-radio-group>',
    sub('Share', item('Email')),
    item('Delete', 'variant="destructive"'),
  ].join('');

  async function withSubmenu() {
    await wide();
    const page = await mount(roomy(menu(everything)));
    await openByKey(page, '{Enter}');
    named(page, 'Share').focus();
    await press('{ArrowRight}');
    await reads('Email');
    await arrived(submenu(page, 'Share'));
    return page;
  }

  test('are in the accessibility tree', async () => {
    const page = await withSubmenu();

    const nodes = await accessibleNodes(page);

    const of = (role: string) => nodes.filter((node) => node.role === role);
    expect(of('menu').map((node) => node.name)).toEqual(['Options', 'Share']);
    expect(of('group').map((node) => node.name)).toEqual(['Account', 'Position']);
    expect(of('separator')).toHaveLength(1);
    expect(of('menuitem').map((node) => node.name)).toEqual(['Profile ⌘P', 'Billing', 'Share', 'Email', 'Delete']);
    expect(of('menuitem').map((node) => node.disabled === true)).toEqual([false, true, false, false, false]);
    const checked = (role: string) => of(role).map((node) => [node.name, String(node.checked ?? false)]);
    expect(checked('menuitemcheckbox')).toEqual([
      ['Status bar', 'true'],
      ['Panel', 'false'],
    ]);
    expect(checked('menuitemradio')).toEqual([
      ['top', 'true'],
      ['bottom', 'false'],
    ]);
    expect(of('menuitem').find((node) => node.name === 'Share')!.expanded).toBe(true);
    expect(of('button')[0]).toMatchObject({ name: 'Options', expanded: true });
  });

  test('the triggers say what they open', async () => {
    const page = await withSubmenu();
    const button = part(trigger(page), 'button');

    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(part(named(page, 'Share'), 'item').getAttribute('aria-haspopup')).toBe('menu');
  });

  test('an aria-label on the content wins', async () => {
    const page = await mount(menu(threeItems, '', 'aria-label="Account"'));
    await openByClick(page);

    expect(await accessibleNames(page, 'menu')).toEqual(['Account']);
  });

  test.each([
    ['a shadcn-button', '<shadcn-button aria-label="More" size="icon"><svg></svg></shadcn-button>'],
    ['a native button', '<button aria-label="More"><svg></svg></button>'],
  ])('a menu opened by an icon on %s has its name', async (_, control) => {
    const page = await mount(menu(threeItems).replace('<shadcn-button>Options</shadcn-button>', control));

    await click(get(page, 'shadcn-dropdown-menu-trigger > *'));
    await arrived(content(page));

    expect(await accessibleNames(page, 'menu')).toEqual(['More']);
  });

  test('axe finds nothing, light or dark, with a submenu open', async () => {
    const page = await withSubmenu();

    expect(await axeViolations(page)).toEqual([]);
  });

  test('axe finds nothing with the trigger of a closed menu', async () => {
    const page = await mount(menu(everything));

    expect(await axeViolations(page)).toEqual([]);
  });
});

/** How the text of a part of an item stands out from what is behind it, as a contrast ratio. */
function contrast(element: HTMLElement, surface: HTMLElement): number {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const paint = (color: string) => {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  };
  const luminance = () => {
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  paint(getComputedStyle(surface).backgroundColor);
  paint(getComputedStyle(element).backgroundColor);
  const behind = luminance();
  paint(getComputedStyle(element).color);
  const text = luminance();
  return (Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05);
}

describe('the look', () => {
  test.each(['light', 'dark'])('destructive text is at least 4.5:1 in %s, at rest and focused', async (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    const page = await mount(menu(item('Keep') + item('Delete', 'variant="destructive"')));
    await openByKey(page, '{Enter}', 'Keep');
    await arrived(content(page));
    const element = part(named(page, 'Delete'), 'item');
    const resting = contrast(element, panel(content(page)));

    await press('{ArrowDown}');
    const tint = getComputedStyle(element).backgroundColor;

    expect(resting).toBeGreaterThanOrEqual(4.5);
    expect(tint).not.toBe('rgba(0, 0, 0, 0)');
    expect(contrast(element, panel(content(page)))).toBeGreaterThanOrEqual(4.5);
  });

  test('has the base-nova sizes', async () => {
    const page = await mount(
      menu(
        `<shadcn-dropdown-menu-label>Label</shadcn-dropdown-menu-label>${item('<svg></svg>Icon')}${item('Inset', 'inset')}${separator}`,
      ),
    );
    await openByClick(page);
    const style = (element: Element) => getComputedStyle(element);
    const surface = style(panel(content(page)));
    const first = part(named(page, 'Icon'), 'item');
    const icon = get(page, 'svg').getBoundingClientRect();
    const line = part(get(page, 'shadcn-dropdown-menu-separator'), 'separator');

    expect([surface.paddingTop, surface.borderTopLeftRadius, surface.minWidth]).toEqual(['4px', '10px', '128px']);
    expect([style(first).padding, style(first).columnGap, style(first).fontSize]).toEqual(['4px 6px', '6px', '14px']);
    expect(first.getBoundingClientRect().height).toBeCloseTo(28, 0);
    expect([icon.width, icon.height]).toEqual([16, 16]);
    expect(style(part(named(page, 'Inset'), 'item')).paddingLeft).toBe('28px');
    expect(style(part(get(page, 'shadcn-dropdown-menu-label'), 'label')).fontSize).toBe('12px');
    expect(line.getBoundingClientRect().width).toBeCloseTo(panel(content(page)).getBoundingClientRect().width, 0);
  });

  test('is as wide as its trigger, and at least 8rem', async () => {
    const wideTrigger = await mount(
      menu(threeItems).replace('<shadcn-button>', '<shadcn-button style="width: 220px">'),
    );
    await openByClick(wideTrigger);

    expect(panel(content(wideTrigger)).getBoundingClientRect().width).toBeCloseTo(220, 0);
  });

  test.each(['ltr', 'rtl'])('in %s, the check is at the inline end', async (dir) => {
    const page = await mount(`<div dir="${dir}">${menu(checkbox('On', 'checked'))}</div>`);
    await openByClick(page);
    const box = part(named(page, 'On'), 'item').getBoundingClientRect();
    const check = named(page, 'On').shadowRoot!.querySelector('svg')!.getBoundingClientRect();

    const gap = dir === 'ltr' ? box.right - check.right : check.left - box.left;
    expect(gap).toBeCloseTo(8, 0);
  });
});

describe('position', () => {
  const box = (element: Element) => element.getBoundingClientRect();

  test.each(['ltr', 'rtl'])('in %s, opens 4px below the trigger with the start edges in line', async (dir) => {
    const page = await mount(`<div dir="${dir}" style="padding: 0 40px">${menu(threeItems)}</div>`);
    await openByClick(page);

    const surface = box(panel(content(page)));

    const edge = dir === 'ltr' ? 'left' : 'right';
    expect(surface.top - box(trigger(page)).bottom).toBeCloseTo(4, 0);
    expect(surface[edge]).toBeCloseTo(box(trigger(page))[edge], 0);
  });

  test('takes side, align and their offsets', async () => {
    await wide();
    const page = await mount(
      `<div style="padding: 200px 300px">${menu(threeItems, '', 'side="right" align="end" side-offset="10" align-offset="6"')}</div>`,
    );
    await openByClick(page);

    const [surface, button] = [box(panel(content(page))), box(trigger(page))];

    expect(surface.left - button.right).toBeCloseTo(10, 0);
    expect(button.bottom - surface.bottom).toBeCloseTo(6, 0);
  });

  test.each(['ltr', 'rtl'])('in %s, a submenu opens towards inline end, 3px above its trigger', async (dir) => {
    await wide();
    const page = await mount(roomy(menu(nested), dir));
    await openByKey(page, '{Enter}', 'New');
    named(page, 'Share').focus();
    await press(dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');
    await reads('Email');
    await arrived(submenu(page, 'Share'));

    const [surface, item1] = [box(panel(submenu(page, 'Share'))), box(part(named(page, 'Share'), 'item'))];

    expect(dir === 'ltr' ? surface.left - item1.right : item1.left - surface.right).toBeCloseTo(0, 0);
    expect(item1.top - surface.top).toBeCloseTo(3, 0);
  });

  test('a menu too long for either side stays with its trigger and scrolls', async () => {
    const many = Array.from({ length: 80 }, (_, index) => `<shadcn-dropdown-menu-item>${index}</shadcn-dropdown-menu-item>`).join('');
    const page = await mount(`<div style="position: fixed; top: 45vh; left: 8px">${menu(many)}</div>`);
    const trigger = get(page, 'shadcn-dropdown-menu-trigger');

    await click(get(trigger, 'button, shadcn-button'));
    await settle();

    const surface = part(get(page, 'shadcn-dropdown-menu-content'), 'content');
    await expect.poll(() => surface.getBoundingClientRect().top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom);
    expect(surface.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(surface.scrollHeight).toBeGreaterThan(surface.clientHeight);
  });

  test('a submenu flips where there is no room', async () => {
    await wide();
    const page = await mount(`<div style="display: flex; justify-content: flex-end">${menu(nested)}</div>`);
    await openByKey(page, '{Enter}', 'New');
    named(page, 'Share').focus();

    await press('{ArrowRight}');
    await reads('Email');

    const surface = box(await arrived(submenu(page, 'Share')));
    expect(surface.right).toBeCloseTo(box(part(named(page, 'Share'), 'item')).left, 0);
    expect(isHittable(named(page, 'Email'))).toBe(true);
  });

  test('a menu taller than the window scrolls inside itself', async () => {
    const many = Array.from({ length: 60 }, (_, index) => item(`Item ${index + 1}`)).join('');
    const page = await mount(menu(many));
    await openByKey(page, '{Enter}', 'Item 1');
    const surface = await arrived(content(page));

    expect(box(surface).bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(box(surface).top).toBeGreaterThanOrEqual(0);
    expect(surface.scrollHeight).toBeGreaterThan(surface.clientHeight);
    await press('{End}');
    expect(focused()).toBe('Item 60');
    expect(isHittable(named(page, 'Item 60'))).toBe(true);
    await press('{Home}');
    expect(isHittable(named(page, 'Item 1'))).toBe(true);
    expect(surface.scrollTop).toBe(0);
    for (let step = 0; step < 40; step += 1) await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(focused()).toBe('Item 41');
    expect(isHittable(named(page, 'Item 41'))).toBe(true);
    expect(window.scrollY).toBe(0);
  });

  test('is not modal: the page scrolls and the menu follows its trigger', async () => {
    const page = await mount(
      `<div style="padding-top: 100px">${menu(threeItems)}<div style="height: 2000px"></div></div>`,
    );
    await openByClick(page);

    window.scrollTo(0, 60);

    await vi.waitFor(() =>
      expect(box(panel(content(page))).top - box(trigger(page)).bottom).toBeCloseTo(4, 0),
    );
    expect(window.scrollY).toBe(60);
    expect(host(page).open).toBe(true);
    window.scrollTo(0, 0);
  });
});

describe('in a dialog', () => {
  const inDialog = `
    <shadcn-dialog open>
      <shadcn-dialog-content>
        <shadcn-dialog-title>Edit</shadcn-dialog-title>
        <p>Some text in the dialog.</p>
        ${menu(nested)}
      </shadcn-dialog-content>
    </shadcn-dialog>
  `;
  const dialogOpen = (page: ParentNode) => get<Dialog>(page, 'shadcn-dialog').open;

  async function inSubmenu() {
    await wide();
    const page = await mount(inDialog);
    await openByKey(page, '{Enter}', 'New');
    named(page, 'Share').focus();
    await press('{ArrowRight}');
    await reads('Email');
    await arrived(submenu(page, 'Share'));
    return page;
  }

  test('shows above it and can be used', async () => {
    const page = await inSubmenu();

    expect(isHittable(named(page, 'Email'))).toBe(true);
    expect(isHittable(named(page, 'Delete'))).toBe(true);
  });

  test('Escape closes the submenu, then the menu, then the dialog', async () => {
    const page = await inSubmenu();

    await press('{Escape}');
    await reads('Share');
    expect([host(page).open, dialogOpen(page)]).toEqual([true, true]);
    await press('{Escape}');
    expect([host(page).open, dialogOpen(page)]).toEqual([false, true]);
    expect(hasFocusWithin(trigger(page))).toBe(true);
    await press('{Escape}');

    expect(dialogOpen(page)).toBe(false);
  });

  test('a press on the dialog closes the menus and not the dialog', async () => {
    const page = await inSubmenu();

    await userEvent.click(get(page, 'p'));
    await settle();

    expect([host(page).open, dialogOpen(page)]).toEqual([false, true]);
    expect((get(page, 'shadcn-dropdown-menu-sub') as DropdownMenuSub).open).toBe(false);
  });
});
