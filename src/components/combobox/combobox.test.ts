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
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../field/index.js';
import '../label/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { Combobox, ComboboxFilter } from './index.js';

/** Resolves when the popup has opened and stopped moving, so that a place measured in it stays right. */
const still = (content: Element) =>
  Promise.all(content.shadowRoot!.getAnimations().map((animation) => animation.finished));

const item = (value: string, text: string, attributes = '') =>
  `<shadcn-combobox-item value="${value}" ${attributes}>${text}</shadcn-combobox-item>`;

const fruit = [
  item('apple', 'Apple'),
  item('banana', 'Banana'),
  item('blueberry', 'Blueberry'),
  item('grapes', 'Grapes', 'disabled'),
  item('pear', 'Pear', 'keywords="williams"'),
].join('');

const content = (items = fruit) => `
  <shadcn-combobox-content>
    <shadcn-combobox-empty>No fruit found.</shadcn-combobox-empty>
    <shadcn-combobox-list>${items}</shadcn-combobox-list>
  </shadcn-combobox-content>`;

const combobox = (attributes = '', items = fruit, input = '') => `
  <shadcn-combobox ${attributes}>
    <shadcn-combobox-input aria-label="Fruit" ${input}></shadcn-combobox-input>
    ${content(items)}
  </shadcn-combobox>`;

const chips = (attributes = '') => `
  <shadcn-combobox multiple ${attributes}>
    <shadcn-combobox-chips>
      <shadcn-combobox-chips-input aria-label="Fruit"></shadcn-combobox-chips-input>
    </shadcn-combobox-chips>
    ${content()}
  </shadcn-combobox>`;

const popupCombobox = (attributes = '') => `
  <label for="c">Fruit</label>
  <shadcn-combobox id="c" placeholder="Pick a fruit" ${attributes}>
    <shadcn-combobox-trigger></shadcn-combobox-trigger>
    <shadcn-combobox-content>
      <shadcn-combobox-input show-trigger="false"></shadcn-combobox-input>
      <shadcn-combobox-empty>No fruit found.</shadcn-combobox-empty>
      <shadcn-combobox-list>${fruit}</shadcn-combobox-list>
    </shadcn-combobox-content>
  </shadcn-combobox>`;

type Referencing = Element & { ariaActiveDescendantElement: Element | null; ariaControlsElements: Element[] | null };

const element = (page: Element) => get<Combobox>(page, 'shadcn-combobox');
const input = (page: Element) =>
  element(page).searchInput! as HTMLInputElement & Referencing;
const popup = (page: Element) => part(get(page, 'shadcn-combobox-content'), 'content');
// The popup stays on screen while it fades, so this reads where it is heading.
const isOpen = (page: Element) => popup(page).matches(':popover-open') && popup(page).dataset.state === 'open';
const active = (page: Element) => input(page).ariaActiveDescendantElement?.textContent?.trim() ?? null;
const listed = (page: Element) =>
  [...page.querySelectorAll<HTMLElement>('shadcn-combobox-item')]
    .filter((each) => each.getClientRects().length)
    .map((each) => each.textContent!.trim());
const status = (page: Element) => element(page).shadowRoot!.querySelector('[role="status"]')!.textContent;
const inputPart = (page: Element, name: string) => part(get(page, 'shadcn-combobox-input'), name);
const chipValues = (page: Element) =>
  get(page, 'shadcn-combobox-chips')
    .shadowRoot!.querySelectorAll<HTMLElement & { value: string }>('shadcn-combobox-chip');
const chipNames = (page: Element) => [...chipValues(page)].map((chip) => chip.value);
const focusedChip = () => {
  let node: Node | null = deepActiveElement();
  while (node) {
    if (node instanceof Element && node.localName === 'shadcn-combobox-chip') return (node as Element & { value: string }).value;
    node = node instanceof ShadowRoot ? node.host : node.parentNode;
  }
  return null;
};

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

describe('shadcn-combobox names and roles', () => {
  test('the input is a combobox named by a label, and the open list is named after it', async () => {
    const page = await mount(`<label for="c">Fruit</label>
      <shadcn-combobox id="c" value="banana"><shadcn-combobox-input></shadcn-combobox-input>${content()}</shadcn-combobox>`);

    expect(await accessibleNames(page, 'combobox')).toEqual(['Fruit']);
    expect(input(page).value).toBe('Banana');
    expect(input(page).getAttribute('aria-expanded')).toBe('false');

    await focusInput(page);
    await press('{ArrowDown}');

    expect(input(page).getAttribute('aria-expanded')).toBe('true');
    expect(await accessibleNames(page, 'listbox')).toEqual(['Fruit']);
    expect(input(page).ariaControlsElements).toEqual([get(page, 'shadcn-combobox-list')]);
    expect(active(page)).toBe('Banana');
    const options = (await accessibleNodes(page)).filter((node) => node.role === 'option');
    expect(options.map((node) => [node.name, node.selected ?? false, node.disabled ?? false])).toEqual([
      ['Apple', false, false],
      ['Banana', true, false],
      ['Blueberry', false, false],
      ['Grapes', false, true],
      ['Pear', false, false],
    ]);
  });

  test('a shadcn-field names and describes it, and its label focuses the input without opening', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-field-label>Favourite fruit</shadcn-field-label>
        <shadcn-combobox><shadcn-combobox-input></shadcn-combobox-input>${content()}</shadcn-combobox>
        <shadcn-field-description>You may change it later.</shadcn-field-description>
      </shadcn-field>`);

    const [found] = (await accessibleNodes(page)).filter((node) => node.role === 'combobox');

    expect(found).toMatchObject({ name: 'Favourite fruit', description: 'You may change it later.' });

    await click(get(page, 'shadcn-field-label'));

    expect(hasFocusWithin(element(page))).toBe(true);
    expect(isOpen(page)).toBe(false);
  });

  test('a click on a label around it, or for it, focuses it without opening', async () => {
    for (const markup of [
      `<label>Fruit <shadcn-combobox><shadcn-combobox-input></shadcn-combobox-input>${content()}</shadcn-combobox></label>`,
      `<label for="l">Fruit</label><shadcn-combobox id="l"><shadcn-combobox-input></shadcn-combobox-input>${content()}</shadcn-combobox>`,
    ]) {
      const page = await mount(markup);

      await userEvent.click(get(page, 'label'), { position: { x: 4, y: 4 } });
      await settle();

      expect(hasFocusWithin(element(page))).toBe(true);
      expect(isOpen(page)).toBe(false);
      page.remove();
    }
  });

  test('the buttons in the field have names that can be changed', async () => {
    const page = await mount(combobox('value="apple"'));
    expect(inputPart(page, 'trigger').getAttribute('aria-label')).toBe('Show options');

    const other = await mount(combobox('value="apple"', fruit, 'show-clear clear-label="Leeren"'));
    expect(inputPart(other, 'clear').getAttribute('aria-label')).toBe('Leeren');
  });

  test('axe finds nothing, closed, open and with no results', async () => {
    const page = await mount(combobox());
    expect(await axeViolations(page)).toEqual([]);

    await focusInput(page);
    await press('{ArrowDown}');
    expect(await axeViolations(page)).toEqual([]);

    await press('zzz');
    expect(await axeViolations(page)).toEqual([]);
  });

  test('axe finds nothing with chips and groups', async () => {
    const page = await mount(`
      <shadcn-combobox multiple>
        <shadcn-combobox-chips><shadcn-combobox-chips-input aria-label="Food"></shadcn-combobox-chips-input></shadcn-combobox-chips>
        <shadcn-combobox-content>
          <shadcn-combobox-list>
            <shadcn-combobox-group><shadcn-combobox-label>Fruit</shadcn-combobox-label>${item('a', 'Apple')}</shadcn-combobox-group>
            <shadcn-combobox-separator></shadcn-combobox-separator>
            <shadcn-combobox-group><shadcn-combobox-label>Vegetables</shadcn-combobox-label>${item('c', 'Carrot')}</shadcn-combobox-group>
          </shadcn-combobox-list>
        </shadcn-combobox-content>
      </shadcn-combobox>`);
    element(page).values = ['a'];
    await settle();
    await focusInput(page);
    await press('{ArrowDown}');

    expect(await accessibleNames(page, 'group')).toEqual(['Fruit', 'Vegetables']);
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-combobox search', () => {
  test('typing opens the list, narrows it and highlights the first match', async () => {
    const page = await mount(combobox());
    await focusInput(page);

    await press('b');

    expect(isOpen(page)).toBe(true);
    expect(listed(page)).toEqual(['Banana', 'Blueberry']);
    expect(active(page)).toBe('Banana');
    expect(status(page)).toBe('2 results');

    await press('lu');

    expect(listed(page)).toEqual(['Blueberry']);
    expect(status(page)).toBe('1 result');
  });

  test('case, accents and keywords', async () => {
    const page = await mount(combobox('', fruit + item('creme', 'Crème brûlée')));
    await focusInput(page);

    await press('CREME BRU');
    expect(listed(page)).toEqual(['Crème brûlée']);

    await press('{Control>}a{/Control}williams');
    expect(listed(page)).toEqual(['Pear']);
  });

  test('says when nothing is found, with the empty state’s words', async () => {
    const page = await mount(combobox());
    await focusInput(page);

    await press('zzz');

    expect(listed(page)).toEqual([]);
    expect(get(page, 'shadcn-combobox-empty').getClientRects().length).toBe(1);
    expect(status(page)).toBe('No fruit found.');
    expect(active(page)).toBe(null);
  });

  test('a page can decide what matches', async () => {
    const page = await mount(combobox());
    const startsWith: ComboboxFilter = (each, query) => each.label.toLowerCase().startsWith(query.toLowerCase());
    element(page).filter = startsWith;
    await focusInput(page);

    await press('a');

    expect(listed(page)).toEqual(['Apple']);
  });

  test('disable-filter leaves the items to the page, which can replace them as the user types', async () => {
    const page = await mount(combobox('disable-filter', item('a', 'Aachen')));
    const list = get(page, 'shadcn-combobox-list');
    element(page).addEventListener('combobox-input-value-change', (event) => {
      const { inputValue } = (event as CustomEvent<{ inputValue: string }>).detail;
      setTimeout(() => (list.innerHTML = item(`${inputValue}-1`, `${inputValue} one`) + item(`${inputValue}-2`, 'two')));
    });
    await focusInput(page);

    await press('x');
    await expect.poll(() => listed(page)).toEqual(['x one', 'two']);
    await expect.poll(() => active(page)).toBe('x one');
    expect(status(page)).toBe('2 results');

    await press('{Enter}');

    expect(element(page).value).toBe('x-1');
    expect(input(page).value).toBe('x one');

    list.innerHTML = item('other', 'Other');
    await settle();

    expect(element(page).value).toBe('x-1');
    expect(input(page).value).toBe('x one');
  });

  test('groups and separators follow the results', async () => {
    const page = await mount(`
      <shadcn-combobox>
        <shadcn-combobox-input aria-label="Food"></shadcn-combobox-input>
        <shadcn-combobox-content>
          <shadcn-combobox-group><shadcn-combobox-label>Fruit</shadcn-combobox-label>${item('a', 'Apple')}</shadcn-combobox-group>
          <shadcn-combobox-separator></shadcn-combobox-separator>
          <shadcn-combobox-group><shadcn-combobox-label>Vegetables</shadcn-combobox-label>${item('c', 'Carrot')}</shadcn-combobox-group>
        </shadcn-combobox-content>
      </shadcn-combobox>`);
    const [fruits, vegetables] = page.querySelectorAll('shadcn-combobox-group');
    const separator = get(page, 'shadcn-combobox-separator');
    const visible = (each: Element) => each.getClientRects().length > 0;
    await focusInput(page);

    await press('{ArrowDown}');
    expect([visible(fruits), visible(separator), visible(vegetables)]).toEqual([true, true, true]);

    await press('car');
    expect([visible(fruits), visible(separator), visible(vegetables)]).toEqual([false, false, true]);
  });
});

describe('shadcn-combobox keys', () => {
  test('the arrows wrap and skip disabled options, and Enter chooses', async () => {
    const page = await mount(combobox());
    await focusInput(page);

    await press('{ArrowDown}');
    expect(active(page)).toBe('Apple');
    await press('{ArrowUp}');
    expect(active(page)).toBe('Pear');
    await press('{ArrowUp}');
    expect(active(page)).toBe('Blueberry');
    await press('{ArrowDown}{ArrowDown}');
    expect(active(page)).toBe('Apple');
    await press('{PageDown}');
    expect(active(page)).toBe('Pear');
    await press('{PageUp}{ArrowDown}{Enter}');

    expect(element(page).value).toBe('banana');
    expect(input(page).value).toBe('Banana');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(input(page));
  });

  test('Alt+Down opens without a highlight, and Alt+Up chooses and closes', async () => {
    const page = await mount(combobox());
    await focusInput(page);

    await press('{Alt>}{ArrowDown}{/Alt}');
    expect(isOpen(page)).toBe(true);
    expect(active(page)).toBe(null);

    await press('{ArrowDown}{ArrowDown}{Alt>}{ArrowUp}{/Alt}');
    expect(isOpen(page)).toBe(false);
    expect(element(page).value).toBe('banana');
  });

  test('Escape closes the list, then empties the field', async () => {
    const page = await mount(combobox('value="banana"'));
    await focusInput(page);
    await press('{ArrowDown}');

    await press('{Escape}');
    expect(isOpen(page)).toBe(false);
    expect(element(page).value).toBe('banana');

    await press('{Escape}');
    expect(element(page).value).toBe('');
    expect(input(page).value).toBe('');
  });

  test('in a dialog, Escape reaches the dialog once the field is empty', async () => {
    const page = await mount(`
      <shadcn-dialog>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Settings</shadcn-dialog-title>
          ${combobox()}
        </shadcn-dialog-content>
      </shadcn-dialog>`);
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    dialog.open = true;
    await settle();
    await focusInput(page);
    await press('{ArrowDown}{Enter}');
    expect(element(page).value).toBe('apple');
    await press('{ArrowDown}');
    expect(isOpen(page)).toBe(true);
    expect(isHittable(get(page, 'shadcn-combobox-item[value="pear"]'))).toBe(true);

    await press('{Escape}');
    expect(isOpen(page)).toBe(false);
    expect(dialog.open).toBe(true);

    await press('{Escape}');
    expect(element(page).value).toBe('');
    expect(dialog.open).toBe(true);

    await press('{Escape}');
    expect(dialog.open).toBe(false);
  });

  test('Tab closes the list, chooses nothing and moves on', async () => {
    const page = await mount(`${combobox()}<button>Next</button>`);
    await focusInput(page);
    await press('{ArrowDown}{ArrowDown}');

    await press('{Tab}');

    expect(isOpen(page)).toBe(false);
    expect(element(page).value).toBe('');
    expect(deepActiveElement()).toBe(get(page, 'button'));
  });

  test('leaving the field with a search that chose nothing shows the choice again', async () => {
    const page = await mount(`${combobox('value="pear"')}<button>Next</button>`);
    await focusInput(page);
    await press('{Control>}a{/Control}ban');

    await press('{Tab}');

    expect(element(page).value).toBe('pear');
    expect(input(page).value).toBe('Pear');
  });

  test('emptying the field clears the value', async () => {
    const page = await mount(combobox('value="pear"'));
    await focusInput(page);

    await press('{Control>}a{/Control}{Backspace}');

    expect(element(page).value).toBe('');
    expect(listed(page)).toHaveLength(5);
  });
});

describe('shadcn-combobox pointer', () => {
  test('a click in the field opens, hover highlights and a click chooses', async () => {
    const page = await mount(combobox());

    await click(input(page));
    expect(isOpen(page)).toBe(true);

    await userEvent.hover(get(page, 'shadcn-combobox-item[value="blueberry"]'));
    await settle();
    expect(active(page)).toBe('Blueberry');

    await click(get(page, 'shadcn-combobox-item[value="banana"]'));
    expect(element(page).value).toBe('banana');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(input(page));
  });

  test('a disabled option cannot be chosen', async () => {
    const page = await mount(combobox());
    await click(input(page));

    await userEvent.click(get(page, 'shadcn-combobox-item[value="grapes"]'), { force: true });
    await settle();

    expect(element(page).value).toBe('');
    expect(isOpen(page)).toBe(true);
  });

  test('the chevron opens and closes, and leaves focus in the field', async () => {
    const page = await mount(combobox());

    await click(inputPart(page, 'trigger'));
    expect(isOpen(page)).toBe(true);
    expect(deepActiveElement()).toBe(input(page));

    await click(inputPart(page, 'trigger'));
    expect(isOpen(page)).toBe(false);
  });

  test('the clear button empties the value', async () => {
    const page = await mount(combobox('value="apple"', fruit, 'show-clear'));

    await click(inputPart(page, 'clear'));

    expect(element(page).value).toBe('');
    expect(input(page).value).toBe('');
    expect(deepActiveElement()).toBe(input(page));
  });

  test('a press outside closes it', async () => {
    const page = await mount(`<button>Elsewhere</button><div style="height: 300px"></div>${combobox()}`);
    await click(input(page));

    await click(get(page, 'button'));

    expect(isOpen(page)).toBe(false);
  });

  test('nothing clips the list', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 40px">${combobox()}</div>`);

    await click(input(page));

    expect(isHittable(get(page, 'shadcn-combobox-item[value="pear"]'))).toBe(true);
  });

  test('it opens upwards where there is no room below', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 8px; left: 8px">${combobox()}</div>`);

    await click(input(page));

    const field = get(page, 'shadcn-combobox-input').getBoundingClientRect();
    await expect.poll(() => popup(page).getBoundingClientRect().bottom <= field.top).toBe(true);
  });
});

describe('shadcn-combobox events', () => {
  test('a choice fires the events, a script fires none', async () => {
    const page = await mount(combobox());
    const events = record(page, 'input', 'change', 'combobox-value-change', 'combobox-change');

    element(page).value = 'pear';
    element(page).open = true;
    element(page).open = false;
    await settle();
    expect(events).toEqual([]);

    await focusInput(page);
    await press('{ArrowDown}{ArrowDown}{Enter}');

    expect(events.map(([name]) => name)).toEqual(['combobox-value-change', 'input', 'change', 'combobox-change']);
    expect(events[0][1]).toEqual({ value: 'apple', values: ['apple'] });
    expect(events[3][1]).toEqual({ value: 'apple', label: 'Apple' });
  });

  test('typing fires no native events, only the input value events', async () => {
    const page = await mount(combobox());
    const events = record(page, 'input', 'change', 'combobox-input', 'combobox-input-value-change', 'combobox-input-keydown');
    await focusInput(page);

    await press('a');

    expect(events).toEqual([
      ['combobox-input-keydown', { key: 'a' }],
      ['combobox-input-value-change', { inputValue: 'a' }],
      ['combobox-input', { value: 'a' }],
    ]);
  });

  test('preventing the events keeps things as they were', async () => {
    const page = await mount(combobox('value="apple"'));
    const root = element(page);
    const stop = (event: Event) => event.preventDefault();

    root.addEventListener('combobox-open-change', stop);
    await click(input(page));
    expect(isOpen(page)).toBe(false);
    root.removeEventListener('combobox-open-change', stop);

    root.addEventListener('combobox-value-change', stop);
    await focusInput(page);
    await press('{ArrowDown}{ArrowDown}{Enter}');
    expect(root.value).toBe('apple');
    root.removeEventListener('combobox-value-change', stop);

    root.addEventListener('combobox-input-value-change', stop);
    await press('x');
    expect(input(page).value).toBe('Apple');
  });

  test('a disabled or read-only combobox does not open or change', async () => {
    for (const attribute of ['disabled', 'readonly']) {
      const page = await mount(combobox(`value="apple" ${attribute}`, fruit, 'show-clear'));

      input(page).focus();
      await userEvent.click(input(page), { force: true });
      await press('{ArrowDown}{Escape}');

      expect(isOpen(page)).toBe(false);
      expect(element(page).value).toBe('apple');
      expect((inputPart(page, 'clear') as HTMLButtonElement & { disabled: boolean }).disabled).toBe(true);
      page.remove();
    }
  });
});

describe('shadcn-combobox in a form', () => {
  const form = (inner: string) => `<form>${inner}<button type="submit">Send</button></form>`;

  test('submits its value, is required, and resets', async () => {
    const page = await mount(form(combobox('name="fruit" required')));
    const root = element(page);
    const owner = get<HTMLFormElement>(page, 'form');

    expect(root.validity.valueMissing).toBe(true);
    expect(input(page).getAttribute('aria-required')).toBe('true');

    await focusInput(page);
    await press('{ArrowDown}{Enter}');

    expect(root.validity.valid).toBe(true);
    expect(new FormData(owner).getAll('fruit')).toEqual(['apple']);

    owner.reset();
    await settle();

    expect(root.value).toBe('');
    expect(input(page).value).toBe('');
  });

  test('submits every value with multiple', async () => {
    const page = await mount(form(chips('name="fruit"')));
    element(page).values = ['apple', 'pear'];
    await settle();

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('fruit')).toEqual(['apple', 'pear']);
  });

  test('Enter in the closed field submits the form', async () => {
    const page = await mount(form(combobox('name="fruit" value="pear"')));
    let sent: FormDataEntryValue | null = null;
    get<HTMLFormElement>(page, 'form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent = new FormData(event.target as HTMLFormElement).get('fruit');
    });
    await focusInput(page);

    await press('{Enter}');

    expect(sent).toBe('pear');
  });

  test('custom validity and a fieldset', async () => {
    const page = await mount(form(`<fieldset>${combobox('name="fruit" value="pear"')}</fieldset>`));
    const root = element(page);

    root.setCustomValidity('Not that one');
    expect(root.validationMessage).toBe('Not that one');
    root.setCustomValidity('');
    expect(root.validity.valid).toBe(true);

    get<HTMLFieldSetElement>(page, 'fieldset').disabled = true;
    await settle();

    expect(input(page).disabled).toBe(true);
  });

  test('a value can be set before its item exists', async () => {
    const page = await mount(combobox('value="kiwi"'));
    const root = element(page);
    expect(root.value).toBe('kiwi');
    expect(input(page).value).toBe('');

    get(page, 'shadcn-combobox-list').insertAdjacentHTML('beforeend', item('kiwi', 'Kiwi'));
    await settle();

    expect(input(page).value).toBe('Kiwi');
    expect(get(page, 'shadcn-combobox-item[value="kiwi"]').getAttribute('aria-selected')).toBe('true');
  });
});

describe('shadcn-combobox with free text', () => {
  test('what is typed is the value, and Enter settles it', async () => {
    const page = await mount(combobox('allow-custom-value'));
    const events = record(page, 'change');
    await focusInput(page);

    await press('Kiwi');
    expect(element(page).value).toBe('Kiwi');
    expect(events).toEqual([]);

    await press('{Enter}');

    expect(events).toHaveLength(1);
    expect(isOpen(page)).toBe(false);
    expect(input(page).value).toBe('Kiwi');
  });

  test('a listed option can still be chosen, and leaving keeps the text', async () => {
    const page = await mount(`${combobox('allow-custom-value')}<button>Next</button>`);
    await focusInput(page);
    await press('ban{ArrowDown}{Enter}');
    expect(element(page).value).toBe('banana');

    await press('{Control>}a{/Control}Fig{Tab}');

    expect(element(page).value).toBe('Fig');
    expect(input(page).value).toBe('Fig');
  });
});

describe('shadcn-combobox with several values', () => {
  test('Enter adds a chip and keeps the list open', async () => {
    const page = await mount(chips());
    await focusInput(page);

    await press('app{Enter}');

    expect(element(page).values).toEqual(['apple']);
    expect(isOpen(page)).toBe(true);
    expect(input(page).value).toBe('');
    expect(chipNames(page)).toEqual(['apple']);
    expect(listed(page)).toHaveLength(5);

    await press('pea{Enter}');
    expect(element(page).values).toEqual(['apple', 'pear']);

    await click(get(page, 'shadcn-combobox-item[value="apple"]'));
    expect(element(page).values).toEqual(['pear']);
  });

  test('Backspace removes the last chip and says so', async () => {
    const page = await mount(chips());
    element(page).values = ['apple', 'pear'];
    await settle();
    await focusInput(page);

    await press('{Backspace}');

    expect(element(page).values).toEqual(['apple']);
    expect(status(page)).toBe('Pear removed');
  });

  test.each([
    ['ltr', '{ArrowLeft}', '{ArrowRight}'],
    ['rtl', '{ArrowRight}', '{ArrowLeft}'],
  ])('%s: the arrows move into the chips, and Backspace and Delete remove them', async (dir, back, on) => {
    const page = await mount(`<div dir="${dir}">${chips()}</div>`);
    element(page).values = ['apple', 'banana', 'pear'];
    await settle();
    await focusInput(page);

    await press(back);
    expect(focusedChip()).toBe('pear');
    await press(back);
    expect(focusedChip()).toBe('banana');
    await press('{Backspace}');
    expect(element(page).values).toEqual(['apple', 'pear']);
    expect(focusedChip()).toBe('apple');
    await press('{Delete}');
    expect(element(page).values).toEqual(['pear']);
    expect(focusedChip()).toBe('pear');
    await press(on);
    expect(deepActiveElement()).toBe(input(page));
  });

  test('a chip’s button is named after it and removes it', async () => {
    const page = await mount(chips());
    element(page).values = ['apple', 'pear'];
    await settle();

    const button = part<HTMLButtonElement>(chipValues(page)[0], 'remove');
    expect(button.getAttribute('aria-label')).toBe('Remove Apple');

    await click(button);

    expect(element(page).values).toEqual(['pear']);
    expect(hasFocusWithin(element(page))).toBe(true);
  });

  test('a page can draw the chips itself', async () => {
    const page = await mount(`
      <shadcn-combobox multiple>
        <shadcn-combobox-chips>
          <shadcn-combobox-chip value="apple">Green apple</shadcn-combobox-chip>
          <shadcn-combobox-chips-input aria-label="Fruit"></shadcn-combobox-chips-input>
        </shadcn-combobox-chips>
        ${content()}
      </shadcn-combobox>`);
    const root = element(page);
    root.values = ['apple'];
    await settle();
    expect(chipNames(page)).toEqual([]);
    root.addEventListener('combobox-value-change', (event) => {
      const { values } = (event as CustomEvent<{ values: string[] }>).detail;
      for (const chip of page.querySelectorAll<HTMLElement & { value: string }>('shadcn-combobox-chip')) {
        if (!values.includes(chip.value)) chip.remove();
      }
    });
    await focusInput(page);

    await press('{ArrowLeft}{Delete}');

    expect(root.values).toEqual([]);
    expect(page.querySelector('shadcn-combobox-chip')).toBe(null);
    expect(deepActiveElement()).toBe(input(page));
  });

  test('the value element lists what is chosen', async () => {
    const page = await mount(`
      <shadcn-combobox multiple placeholder="Nothing yet">
        <shadcn-combobox-trigger aria-label="Fruit"><shadcn-combobox-value></shadcn-combobox-value></shadcn-combobox-trigger>
        <shadcn-combobox-content><shadcn-combobox-input></shadcn-combobox-input>${fruit}</shadcn-combobox-content>
      </shadcn-combobox>`);
    const value = get(page, 'shadcn-combobox-value');
    expect(value.shadowRoot!.textContent!.trim()).toBe('Nothing yet');

    element(page).values = ['apple', 'pear'];
    await settle();

    expect(value.shadowRoot!.textContent!.trim()).toBe('Apple, Pear');
  });
});

describe('shadcn-combobox with a button and a popup', () => {
  const trigger = (page: Element) => part<HTMLButtonElement>(get(page, 'shadcn-combobox-trigger'), 'trigger');

  test('the button is a combobox named by the label, and focus moves to the search field', async () => {
    const page = await mount(popupCombobox());
    expect(await accessibleNames(page, 'combobox')).toEqual(['Fruit']);
    expect(trigger(page).textContent!.trim()).toBe('Pick a fruit');

    await click(trigger(page));

    expect(isOpen(page)).toBe(true);
    expect(deepActiveElement()).toBe(input(page));
    expect(await accessibleNames(page, 'dialog')).toEqual(['Fruit']);
    expect(await axeViolations(page)).toEqual([]);

    await press('ban{Enter}');

    expect(element(page).value).toBe('banana');
    expect(trigger(page).textContent!.trim()).toBe('Banana');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(trigger(page));
  });

  test('the keys open it, and Escape returns to the button', async () => {
    const page = await mount(popupCombobox());
    trigger(page).focus();
    await settle();

    await press('{ArrowDown}');
    expect(isOpen(page)).toBe(true);
    expect(deepActiveElement()).toBe(input(page));
    expect(active(page)).toBe('Apple');

    await press('{Escape}');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(trigger(page));
  });

  test('a click on the label focuses the button without opening', async () => {
    const page = await mount(popupCombobox());

    await userEvent.click(get(page, 'label'), { position: { x: 4, y: 4 } });
    await settle();

    expect(deepActiveElement()).toBe(trigger(page));
    expect(isOpen(page)).toBe(false);
  });

  test('a clear button shows only while there is a value', async () => {
    const page = await mount(`
      <shadcn-combobox value="apple">
        <shadcn-combobox-trigger aria-label="Fruit"></shadcn-combobox-trigger>
        <shadcn-combobox-clear></shadcn-combobox-clear>
        <shadcn-combobox-content><shadcn-combobox-input></shadcn-combobox-input>${fruit}</shadcn-combobox-content>
      </shadcn-combobox>`);
    const clear = get(page, 'shadcn-combobox-clear');

    await click(part(clear, 'clear'));

    expect(element(page).value).toBe('');
    expect(clear.shadowRoot!.querySelector('button')).toBe(null);
    expect(deepActiveElement()).toBe(trigger(page));
  });
});

test('the pointer resting on the list does not take the highlight from the keys', async () => {
  const page = await mount(combobox());
  await focusInput(page);
  await press('{ArrowDown}');
  await still(get(page, 'shadcn-combobox-content'));
  const box = get(page, 'shadcn-combobox-item[value="banana"]').getBoundingClientRect();
  await movePointer(box.x + box.width / 2, box.y + box.height / 2);
  await settle();

  await press('{ArrowDown}');
  await movePointer(box.x + box.width / 2, box.y + box.height / 2);
  await settle();

  expect(active(page)).toBe('Blueberry');
});

test('Tab moves past the list of a long popup that is closing', async () => {
  const many = Array.from({ length: 40 }, (_, n) => item(`n${n}`, `Item ${n}`)).join('');
  const page = await mount(`${combobox('', many)}<button>Next</button>`);
  await focusInput(page);
  await press('{ArrowDown}');

  await press('{Tab}');

  expect(deepActiveElement()).toBe(get(page, 'button'));
});
