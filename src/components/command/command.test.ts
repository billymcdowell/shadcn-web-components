import { describe, expect, test } from 'vitest';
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
  press,
  settle,
  finger,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import './index.js';
import { commandScore } from './command-score.js';
import type { Command, CommandDialog, CommandInput, CommandItem } from './index.js';

const item = (value: string, text = value, attributes = '') =>
  `<shadcn-command-item value="${value}" ${attributes}>${text}</shadcn-command-item>`;

const content = `
  <shadcn-command-input></shadcn-command-input>
  <shadcn-command-list>
    <shadcn-command-empty>No results found.</shadcn-command-empty>
    <shadcn-command-group heading="Suggestions">
      ${item('calendar', 'Calendar')}
      ${item('search emoji', 'Search Emoji', 'keywords="smile face"')}
      ${item('calculator', 'Calculator', 'disabled')}
    </shadcn-command-group>
    <shadcn-command-separator></shadcn-command-separator>
    <shadcn-command-group heading="Settings">
      <shadcn-command-item>Profile <shadcn-command-shortcut>⌘P</shadcn-command-shortcut></shadcn-command-item>
      <shadcn-command-item value="billing">Billing <shadcn-command-shortcut>⌘B</shadcn-command-shortcut></shadcn-command-item>
      <shadcn-command-item value="settings">Settings <shadcn-command-shortcut>⌘S</shadcn-command-shortcut></shadcn-command-item>
    </shadcn-command-group>
  </shadcn-command-list>
`;

const menu = (attributes = '', inner = content) => `<shadcn-command ${attributes}>${inner}</shadcn-command>`;

type Referencing = Element & { ariaActiveDescendantElement: Element | null; ariaControlsElements: Element[] | null };

const element = (page: Element) => get<Command>(page, 'shadcn-command');
const input = (page: Element) => get<CommandInput>(page, 'shadcn-command-input').input! as HTMLInputElement & Referencing;
const label = (each: Element) =>
  [...each.childNodes]
    .filter((node) => node.nodeName !== 'SHADCN-COMMAND-SHORTCUT')
    .map((node) => node.textContent)
    .join('')
    .trim();
const active = (page: Element) => {
  const found = input(page).ariaActiveDescendantElement;
  return found ? label(found) : null;
};
/** The items on screen, from top to bottom. */
const listed = (page: Element) =>
  [...page.querySelectorAll('shadcn-command-item')]
    .filter((each) => each.getClientRects().length)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
    .map(label);
const headings = (page: Element) =>
  [...page.querySelectorAll('shadcn-command-group')]
    .filter((each) => each.getClientRects().length)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
    .map((each) => each.getAttribute('heading'));
const status = (page: Element) => element(page).shadowRoot!.querySelector('[role="status"]')!.textContent;

async function focusInput(page: Element): Promise<void> {
  input(page).focus();
  await settle();
}

function record(target: EventTarget, ...names: string[]): [string, unknown][] {
  const events: [string, unknown][] = [];
  for (const name of names) {
    target.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe('the ranking', () => {
  test('is that of cmdk', () => {
    expect(commandScore('html', 'html')).toBe(1);
    expect(commandScore('html5', 'html')).toBeCloseTo(0.99);
    expect(commandScore('Open file', 'of')).toBeGreaterThan(commandScore('Proof', 'of'));
    expect(commandScore('curtain', 'uc')).toBeLessThan(commandScore('ouch', 'uc'));
    expect(commandScore('Calendar', 'xyz')).toBe(0);
    expect(commandScore('Emoji', 'smile', ['smile face'])).toBeGreaterThan(0);
  });
});

describe('shadcn-command names and roles', () => {
  test('the field is a combobox over a listbox, with the first item active', async () => {
    const page = await mount(menu());

    expect(await accessibleNames(page, 'combobox')).toEqual(['Search commands']);
    expect(await accessibleNames(page, 'listbox')).toEqual(['Suggestions']);
    // The box around the field is a group too, with no name.
    expect((await accessibleNames(page, 'group')).filter(Boolean)).toEqual(['Suggestions', 'Settings']);
    expect(active(page)).toBe('Calendar');
    expect(input(page).ariaControlsElements).toEqual([get(page, 'shadcn-command-list')]);
    const options = (await accessibleNodes(page)).filter((node) => node.role === 'option');
    expect(options.map((node) => [node.name, node.selected ?? false, node.disabled ?? false])).toEqual([
      ['Calendar', true, false],
      ['Search Emoji', false, false],
      ['Calculator', false, true],
      ['Profile ⌘P', false, false],
      ['Billing ⌘B', false, false],
      ['Settings ⌘S', false, false],
    ]);
  });

  test('the field and the list take the page’s names', async () => {
    const page = await mount(
      menu(
        '',
        `<shadcn-command-input aria-label="Find"></shadcn-command-input>
         <shadcn-command-list label="Commands">${item('a')}</shadcn-command-list>`,
      ),
    );

    expect(await accessibleNames(page, 'combobox')).toEqual(['Find']);
    expect(await accessibleNames(page, 'listbox')).toEqual(['Commands']);
  });

  test('axe finds nothing, with results, without, and with a list that scrolls', async () => {
    const page = await mount(menu());
    expect(await axeViolations(page)).toEqual([]);

    await focusInput(page);
    await press('zzz');
    expect(await axeViolations(page)).toEqual([]);

    const long = await mount(
      menu('', `<shadcn-command-input></shadcn-command-input><shadcn-command-list>${Array.from({ length: 30 }, (_, n) => item(`n${n}`, `Item ${n}`, n === 1 ? 'checked' : '')).join('')}</shadcn-command-list>`),
    );
    // axe asks for a Tab stop in a scroller. This one is scrolled by the arrows in
    // the field, which axe cannot connect to it across the shadow root.
    expect((await axeViolations(long)).filter((found) => found.rule !== 'scrollable-region-focusable')).toEqual([]);
  });
});

describe('shadcn-command search', () => {
  test('ranks items, and orders groups by their best one', async () => {
    const page = await mount(menu());
    get(page, 'shadcn-command-group').insertAdjacentHTML('beforeend', item('approve'));
    await settle();
    await focusInput(page);

    await press('pro');

    expect(headings(page)).toEqual(['Settings', 'Suggestions']);
    expect(listed(page)).toEqual(['Profile', 'approve']);
    expect(active(page)).toBe('Profile');
    expect(get(page, 'shadcn-command-separator').getClientRects()).toHaveLength(0);
    expect(status(page)).toBe('2 results');

    get(page, 'shadcn-command-item[value="approve"]').remove();
    await press('{Backspace}{Backspace}{Backspace}');

    expect(headings(page)).toEqual(['Suggestions', 'Settings']);
    expect(listed(page)).toEqual(['Calendar', 'Search Emoji', 'Calculator', 'Profile', 'Billing', 'Settings']);
    expect(active(page)).toBe('Calendar');
    expect(get(page, 'shadcn-command-separator').getClientRects()).toHaveLength(1);
  });

  test('the order read is the order shown, and no element moves in the page', async () => {
    const page = await mount(menu('', `<shadcn-command-input></shadcn-command-input><shadcn-command-list>${item('a zebra')}${item('zebra')}${item('lazy')}</shadcn-command-list>`));
    const before = [...page.querySelectorAll('shadcn-command-item')];
    await focusInput(page);

    await press('z');

    expect(listed(page)).toEqual(['zebra', 'a zebra', 'lazy']);
    expect(await accessibleNames(page, 'option')).toEqual(['zebra', 'a zebra', 'lazy']);
    expect([...page.querySelectorAll('shadcn-command-item')]).toEqual(before);
    await press('{ArrowDown}');
    expect(active(page)).toBe('a zebra');
  });

  test('keywords and accents count, and the empty message shows when nothing matches', async () => {
    const page = await mount(menu('', `${content}`));
    get(page, 'shadcn-command-group').insertAdjacentHTML('beforeend', item('Café'));
    await settle();
    await focusInput(page);

    await press('smile');
    expect(listed(page)).toEqual(['Search Emoji']);

    await press('{Control>}a{/Control}cafe');
    expect(listed(page)[0]).toBe('Café');

    await press('{Control>}a{/Control}zzz');
    expect(listed(page)).toEqual([]);
    expect(headings(page)).toEqual([]);
    expect(active(page)).toBe(null);
    expect(get(page, 'shadcn-command-empty').getClientRects()).toHaveLength(1);
    expect(status(page)).toBe('No results found.');
    expect(input(page).getAttribute('aria-expanded')).toBe('false');
    expect(await accessibleNames(page, 'listbox')).toEqual([]);

    await press('{Control>}a{/Control}cal');
    expect(input(page).getAttribute('aria-expanded')).toBe('true');
    expect(await accessibleNames(page, 'listbox')).toEqual(['Suggestions']);
  });

  test('a page can rank, or search itself', async () => {
    const page = await mount(menu());
    element(page).filter = (value, search) => (value.endsWith(search) ? 1 : 0);
    await focusInput(page);

    await press('ing');
    expect(listed(page)).toEqual(['Billing']);

    element(page).disableFilter = true;
    await settle();
    expect(listed(page)).toHaveLength(6);
  });

  test('force-mount keeps an item', async () => {
    const page = await mount(menu());
    get(page, 'shadcn-command-group').insertAdjacentHTML('beforeend', item('help', 'Help', 'force-mount'));
    await settle();
    await focusInput(page);

    await press('zzz');

    expect(listed(page)).toEqual(['Help']);
    expect(active(page)).toBe('Help');
  });

  test('items added and removed later are searched and ranked', async () => {
    const page = await mount(menu('', `<shadcn-command-input></shadcn-command-input><shadcn-command-list></shadcn-command-list>`));
    const list = get(page, 'shadcn-command-list');
    expect(active(page)).toBe(null);

    list.innerHTML = item('alpha') + item('beta');
    await settle();
    expect(listed(page)).toEqual(['alpha', 'beta']);
    expect(active(page)).toBe('alpha');

    get(page, 'shadcn-command-item[value="alpha"]').remove();
    await settle();
    expect(active(page)).toBe('beta');

    element(page).value = 'gam';
    await settle();
    list.insertAdjacentHTML('beforeend', item('gamma'));
    await settle();
    expect(listed(page)).toEqual(['gamma']);
    expect(active(page)).toBe('gamma');
  });
});

describe('shadcn-command keys and pointer', () => {
  test('the arrows move past disabled items and stop at the ends unless loop', async () => {
    const page = await mount(menu());
    await focusInput(page);

    await press('{ArrowUp}');
    expect(active(page)).toBe('Calendar');
    await press('{ArrowDown}{ArrowDown}');
    expect(active(page)).toBe('Profile');
    await press('{End}{ArrowDown}');
    expect(active(page)).toBe('Settings');
    await press('{Home}');
    expect(active(page)).toBe('Calendar');

    element(page).loop = true;
    await settle();
    await press('{ArrowUp}');
    expect(active(page)).toBe('Settings');
    await press('{ArrowDown}');
    expect(active(page)).toBe('Calendar');
  });

  test('Alt and the arrows move by group, and Ctrl+N and Ctrl+P move by item', async () => {
    const page = await mount(menu());
    await focusInput(page);

    await press('{Alt>}{ArrowDown}{/Alt}');
    expect(active(page)).toBe('Profile');
    await press('{Alt>}{ArrowUp}{/Alt}');
    expect(active(page)).toBe('Calendar');
    await press('{Control>}n{/Control}');
    expect(active(page)).toBe('Search Emoji');
    await press('{Control>}p{/Control}');
    expect(active(page)).toBe('Calendar');

    element(page).vimBindings = false;
    await press('{Control>}j{/Control}');
    expect(active(page)).toBe('Calendar');
  });

  test('Enter and a click choose, and the event comes from the item', async () => {
    const page = await mount(menu());
    const events = record(page, 'command-select', 'command-item-select', 'input', 'change');
    const chosen: string[] = [];
    get(page, 'shadcn-command-item[value="billing"]').addEventListener('command-select', () => chosen.push('billing'));
    await focusInput(page);

    await press('{ArrowDown}{Enter}');
    await click(get(page, 'shadcn-command-item[value="billing"]'));

    expect(events).toEqual([
      ['command-select', { value: 'search emoji' }],
      ['command-select', { value: 'billing' }],
    ]);
    expect(chosen).toEqual(['billing']);
    expect(deepActiveElement()).toBe(input(page));
  });

  test('an item’s value without the attribute is its text without the shortcut', async () => {
    const page = await mount(menu());
    const events = record(page, 'command-select');

    get<CommandItem>(page, 'shadcn-command-item:not([value])').select();

    expect(events).toEqual([['command-select', { value: 'Profile' }]]);
  });

  test('a disabled item cannot be chosen', async () => {
    const page = await mount(menu());
    const events = record(page, 'command-select');

    await userEvent.click(get(page, 'shadcn-command-item[value="calculator"]'), { force: true });
    get<CommandItem>(page, 'shadcn-command-item[value="calculator"]').select();

    expect(events).toEqual([]);
  });

  test('the pointer makes the item under it active', async () => {
    const page = await mount(menu());

    await userEvent.hover(get(page, 'shadcn-command-item[value="billing"]'));
    await settle();

    expect(active(page)).toBe('Billing');
    expect(get(page, 'shadcn-command-item[value="billing"]').getAttribute('aria-selected')).toBe('true');
  });

  test('a finger makes the item it presses active, until it scrolls', async () => {
    const page = await mount(menu());
    const before = active(page);
    const billing = get(page, 'shadcn-command-item[value="billing"]');
    const { x, y } = billing.getBoundingClientRect();

    finger(billing, 'pointerdown', x + 5, y + 5);
    expect(active(page)).toBe('Billing');
    finger(billing, 'pointercancel', x + 5, y + 5);

    expect(active(page)).toBe(before);
  });

  test('the arrows scroll a long list, and Tab moves past it', async () => {
    const page = await mount(
      `${menu('', `<shadcn-command-input></shadcn-command-input><shadcn-command-list>${Array.from({ length: 30 }, (_, n) => item(`n${n}`, `Item ${n}`)).join('')}</shadcn-command-list>`)}<button>Next</button>`,
    );
    const list = get(page, 'shadcn-command-list');
    await focusInput(page);

    await press('{End}');
    expect(isHittable(get(page, 'shadcn-command-item[value="n29"]'))).toBe(true);

    await press('{Home}');
    expect(list.scrollTop).toBe(0);

    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, 'button'));
  });
});

describe('shadcn-command events', () => {
  test('typing fires command-value-change, which can be prevented; a script fires nothing', async () => {
    const page = await mount(menu());
    const events = record(page, 'command-value-change', 'command-input', 'input', 'change');

    element(page).value = 'ca';
    await settle();
    expect(events).toEqual([]);
    expect(input(page).value).toBe('ca');

    await focusInput(page);
    element(page).value = '';
    await settle();
    await press('b');

    expect(events).toEqual([
      ['command-value-change', { value: 'b' }],
      ['command-input', { value: 'b' }],
    ]);

    element(page).addEventListener('command-value-change', (event) => event.preventDefault());
    await press('x');

    expect(element(page).value).toBe('b');
    expect(input(page).value).toBe('b');
  });
});

describe('shadcn-command-dialog', () => {
  const dialog = (attributes = '') => `
    <button>Before</button>
    <shadcn-command-dialog ${attributes}>
      <shadcn-dialog-trigger slot="trigger"><button id="open">Open</button></shadcn-dialog-trigger>
      ${menu()}
    </shadcn-command-dialog>`;
  const host = (page: Element) => get<CommandDialog>(page, 'shadcn-command-dialog');
  const panel = (page: Element) => host(page).shadowRoot!.querySelector('shadcn-dialog-content')!.shadowRoot!;
  const shown = (page: Element) => panel(page).querySelector('dialog')!.open;

  test('has a name, takes focus into the field, and Escape closes it and returns focus', async () => {
    const page = await mount(dialog());
    const events = record(page, 'command-dialog-open-change', 'open', 'close');

    await click(get(page, '#open'));

    expect(host(page).open).toBe(true);
    await expect.poll(() => deepActiveElement()).toBe(input(page));
    expect(await accessibleNames(document.body, 'dialog')).toEqual(['Command menu']);
    expect(isHittable(get(page, 'shadcn-command-item[value="billing"]'))).toBe(true);
    expect(await axeViolations(page)).toEqual([]);

    await press('bil');
    expect(active(page)).toBe('Billing');
    await press('{Escape}');

    expect(host(page).open).toBe(false);
    await expect.poll(() => deepActiveElement()).toBe(get(page, '#open'));
    expect(events).toEqual([
      ['command-dialog-open-change', { open: true, reason: 'trigger-press' }],
      ['command-dialog-open-change', { open: false, reason: 'escape-key' }],
    ]);
  });

  test('show() and close() fire nothing, and a page’s aria-label names it', async () => {
    const page = await mount(dialog('aria-label="Actions"'));
    const events = record(page, 'command-dialog-open-change');

    host(page).show();
    await settle();

    expect(shown(page)).toBe(true);
    await expect.poll(() => hasFocusWithin(element(page))).toBe(true);
    expect(await accessibleNames(document.body, 'dialog')).toEqual(['Actions']);

    host(page).close();
    await expect.poll(() => shown(page)).toBe(false);
    expect(events).toEqual([]);
  });

  test('preventing the event keeps it open', async () => {
    const page = await mount(dialog());
    host(page).open = true;
    await settle();
    host(page).addEventListener('command-dialog-open-change', (event) => event.preventDefault());
    await expect.poll(() => deepActiveElement()).toBe(input(page));

    await press('{Escape}');

    expect(host(page).open).toBe(true);
  });
});
