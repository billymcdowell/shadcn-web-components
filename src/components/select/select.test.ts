import { describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  cleanup,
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
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../field/index.js';
import '../label/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { Select, SelectValueChangeDetail } from './index.js';

/** Resolves when the popup has opened and stopped moving, so that a place measured in it stays right. */
const still = (content: Element) =>
  Promise.all(content.shadowRoot!.getAnimations().map((animation) => animation.finished));

const item = (value: string, text: string, attributes = '') =>
  `<shadcn-select-item value="${value}" ${attributes}>${text}</shadcn-select-item>`;

const fruit = [
  item('apple', 'Apple'),
  item('banana', 'Banana'),
  item('blueberry', 'Blueberry'),
  item('grapes', 'Grapes', 'disabled'),
  item('pear', 'Pear'),
].join('');

const select = (attributes = '', items = fruit, trigger = '') => `
  <shadcn-select ${attributes}>
    <shadcn-select-trigger aria-label="Fruit">${trigger}</shadcn-select-trigger>
    <shadcn-select-content>${items}</shadcn-select-content>
  </shadcn-select>
`;

type Referencing = Element & { ariaActiveDescendantElement: Element | null; ariaControlsElements: Element[] | null };

const element = (page: Element) => get<Select>(page, 'shadcn-select');
const button = (page: Element) => part<HTMLButtonElement>(get(page, 'shadcn-select-trigger'), 'trigger') as unknown as
  HTMLButtonElement & Referencing;
const popup = (page: Element) => part(get(page, 'shadcn-select-content'), 'content');
// The popup stays on screen while it fades, so this reads where it is heading.
const isOpen = (page: Element) => popup(page).matches(':popover-open') && popup(page).dataset.state === 'open';
/** The text of the option the trigger names as active. */
const active = (page: Element) => button(page).ariaActiveDescendantElement?.textContent?.trim() ?? null;
const shown = (page: Element) => button(page).textContent?.trim();

/** Focus on the trigger, as after Tab. */
async function focusTrigger(page: Element): Promise<void> {
  button(page).focus();
  await settle();
}

/** Every event of these names that reaches the page, with its detail. */
function record(target: EventTarget, ...names: string[]): [string, unknown][] {
  const events: [string, unknown][] = [];
  for (const name of names) {
    target.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe('shadcn-select names and roles', () => {
  test('the trigger is a combobox that shows the placeholder, then the choice', async () => {
    const page = await mount(`<label for="s">Fruit</label>
      <shadcn-select id="s" placeholder="Pick one">
        <shadcn-select-trigger></shadcn-select-trigger>
        <shadcn-select-content>${fruit}</shadcn-select-content>
      </shadcn-select>`);

    expect(await accessibleNames(page, 'combobox')).toEqual(['Fruit']);
    expect(shown(page)).toBe('Pick one');
    expect(button(page).getAttribute('aria-expanded')).toBe('false');

    element(page).value = 'pear';
    await settle();

    expect(shown(page)).toBe('Pear');
  });

  test('a shadcn-field names and describes it', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-field-label>Favourite fruit</shadcn-field-label>
        <shadcn-select><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>${fruit}</shadcn-select-content></shadcn-select>
        <shadcn-field-description>You may change it later.</shadcn-field-description>
      </shadcn-field>`);

    const [combobox] = (await accessibleNodes(page)).filter((node) => node.role === 'combobox');

    expect(combobox).toMatchObject({ name: 'Favourite fruit', description: 'You may change it later.' });

    await click(get(page, 'shadcn-field-label'));

    expect(hasFocusWithin(element(page))).toBe(true);
    expect(isOpen(page)).toBe(false);
  });

  test.each([
    ['a label around it', `<label>Fruit ${'<shadcn-select><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>'}${fruit}</shadcn-select-content></shadcn-select></label>`, 'label'],
    ['a label for it', `<label for="s">Fruit</label><shadcn-select id="s"><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>${fruit}</shadcn-select-content></shadcn-select>`, 'label'],
    ['a shadcn-label', `<shadcn-label for="s">Fruit</shadcn-label><shadcn-select id="s"><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>${fruit}</shadcn-select-content></shadcn-select>`, 'shadcn-label'],
  ])('%s names it, and a click on the label focuses it without opening', async (_case, markup, label) => {
    const page = await mount(markup);

    expect(await accessibleNames(page, 'combobox')).toEqual(['Fruit']);

    await userEvent.click(get(page, label), { position: { x: 4, y: 4 } });
    await settle();

    expect(hasFocusWithin(element(page))).toBe(true);
    expect(isOpen(page)).toBe(false);
  });

  test('a click on an option of a select inside a label does not open the list again', async () => {
    const page = await mount(`<label>Fruit ${select()}</label>`);

    await click(button(page));
    await click(get(page, 'shadcn-select-item[value="banana"]'));

    expect(element(page).value).toBe('banana');
    expect(isOpen(page)).toBe(false);
  });

  test('the open list is named, and its options say which is chosen', async () => {
    const page = await mount(select('value="banana"'));

    await click(button(page));

    expect(await accessibleNames(page, 'listbox')).toEqual(['Fruit']);
    const options = (await accessibleNodes(page)).filter((node) => node.role === 'option');
    expect(options.map((node) => [node.name, node.selected ?? false, node.disabled ?? false])).toEqual([
      ['Apple', false, false],
      ['Banana', true, false],
      ['Blueberry', false, false],
      ['Grapes', false, true],
      ['Pear', false, false],
    ]);
    expect(button(page).ariaControlsElements).toEqual([get(page, 'shadcn-select-content')]);
    expect(button(page).getAttribute('aria-expanded')).toBe('true');
  });

  test('a group takes its name from its label', async () => {
    const page = await mount(
      select(
        '',
        `<shadcn-select-group><shadcn-select-label>Fruit</shadcn-select-label>${item('a', 'Apple')}</shadcn-select-group>
         <shadcn-select-separator></shadcn-select-separator>
         <shadcn-select-group><shadcn-select-label>Vegetables</shadcn-select-label>${item('c', 'Carrot')}</shadcn-select-group>`,
      ),
    );

    await click(button(page));

    expect(await accessibleNames(page, 'group')).toEqual(['Fruit', 'Vegetables']);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('axe finds nothing, closed or open', async () => {
    const page = await mount(`<label for="s">Fruit</label>
      <shadcn-select id="s" value="apple"><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>${fruit}</shadcn-select-content></shadcn-select>`);

    expect(await axeViolations(page)).toEqual([]);

    await focusTrigger(page);
    await press('{ArrowDown}{ArrowDown}');

    expect(await axeViolations(page)).toEqual([]);
  });

  test('where element references are missing, the highlighted option is announced', async () => {
    const page = await mount(select());
    const property = Object.getOwnPropertyDescriptor(Element.prototype, 'ariaActiveDescendantElement')!;
    delete (Element.prototype as unknown as Record<string, unknown>).ariaActiveDescendantElement;
    try {
      await focusTrigger(page);
      await press('{ArrowDown}{ArrowDown}');

      expect(element(page).shadowRoot!.querySelector('[role="status"]')!.textContent).toBe('Banana');
    } finally {
      Object.defineProperty(Element.prototype, 'ariaActiveDescendantElement', property);
    }
  });
});

describe('shadcn-select keys', () => {
  test('opening it makes the first option the active one, and the arrows move on', async () => {
    const page = await mount(select());
    await focusTrigger(page);

    await press('{Enter}');

    expect(isOpen(page)).toBe(true);
    expect(active(page)).toBe('Apple');
    expect(deepActiveElement()).toBe(button(page));

    await press('{ArrowDown}');

    expect(active(page)).toBe('Banana');
  });

  test.each(['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}'])('%s opens at the selected option', async (key) => {
    const page = await mount(select('value="blueberry"'));
    await focusTrigger(page);

    await press(key);

    expect(isOpen(page)).toBe(true);
    expect(active(page)).toBe('Blueberry');
  });

  test('Up opens at the last option when nothing is chosen', async () => {
    const page = await mount(select());
    await focusTrigger(page);

    await press('{ArrowUp}');

    expect(active(page)).toBe('Pear');
  });

  test('arrows stop at the ends and skip disabled options', async () => {
    const page = await mount(select());
    await focusTrigger(page);

    await press('{Enter}{ArrowUp}');
    expect(active(page)).toBe('Apple');

    await press('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(active(page)).toBe('Pear');

    await press('{ArrowDown}');
    expect(active(page)).toBe('Pear');

    await press('{Home}');
    expect(active(page)).toBe('Apple');

    await press('{End}');
    expect(active(page)).toBe('Pear');
  });

  test('Page Down and Page Up move ten options and keep them in view', async () => {
    const many = Array.from({ length: 60 }, (_, index) => item(`${index}`, `Option ${index}`)).join('');
    const page = await mount(select('', many));
    await focusTrigger(page);
    await press('{Enter}{PageDown}');
    expect(active(page)).toBe('Option 10');

    await press('{PageDown}{PageDown}{PageDown}{PageDown}');
    expect(active(page)).toBe('Option 50');
    expect(isHittable(button(page).ariaActiveDescendantElement!)).toBe(true);

    await press('{PageUp}');
    expect(active(page)).toBe('Option 40');
    expect(isHittable(button(page).ariaActiveDescendantElement!)).toBe(true);
  });

  test.each(['{Enter}', ' '])('%s chooses the active option and closes', async (key) => {
    const page = await mount(select());
    await focusTrigger(page);

    await press('{Enter}{ArrowDown}');
    await press(key);

    expect(element(page).value).toBe('banana');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(button(page));
    expect(active(page)).toBe(null);
  });

  test('Escape closes and chooses nothing', async () => {
    const page = await mount(select('value="apple"'));
    await focusTrigger(page);

    await press('{Enter}{ArrowDown}{Escape}');

    expect(isOpen(page)).toBe(false);
    expect(element(page).value).toBe('apple');
    expect(deepActiveElement()).toBe(button(page));
  });

  test('Tab closes, chooses nothing and moves on', async () => {
    const page = await mount(`${select('value="apple"')}<button type="button">Next</button>`);
    await focusTrigger(page);

    await press('{Enter}{ArrowDown}{Tab}');

    expect(isOpen(page)).toBe(false);
    expect(element(page).value).toBe('apple');
    expect(deepActiveElement()).toBe(get(page, 'button'));
  });

  test('Alt+Up chooses and closes', async () => {
    const page = await mount(select());
    await focusTrigger(page);

    await press('{Enter}{ArrowDown}{Alt>}{ArrowUp}{/Alt}');

    expect(element(page).value).toBe('banana');
    expect(isOpen(page)).toBe(false);
  });

  test('typing the start of an option moves to it', async () => {
    const page = await mount(select());
    await focusTrigger(page);
    await press('{Enter}');

    await press('p');
    await press('{Enter}');

    expect(element(page).value).toBe('pear');
  });

  test('a repeated letter goes round, and more letters narrow it down', async () => {
    const page = await mount(select());
    await focusTrigger(page);
    await press('{Enter}');

    await press('b');
    expect(active(page)).toBe('Banana');
    await press('b');
    expect(active(page)).toBe('Blueberry');
  });

  test('typing on the closed list chooses, without opening it', async () => {
    const page = await mount(select());
    const events = record(page, 'change');
    await focusTrigger(page);

    await press('blu');

    expect(element(page).value).toBe('blueberry');
    expect(isOpen(page)).toBe(false);
    expect(events.length).toBeGreaterThan(0);
  });

  test('a space belongs to the word being typed', async () => {
    const page = await mount(select('', item('1', 'New York') + item('2', 'New Zealand')));
    await focusTrigger(page);

    await press('new z');

    expect(element(page).value).toBe('2');
    expect(isOpen(page)).toBe(false);
  });

  test('a disabled select takes no keys or clicks', async () => {
    const page = await mount(select('disabled'));

    await userEvent.click(button(page), { force: true });
    await settle();

    expect(isOpen(page)).toBe(false);
    expect(button(page).disabled).toBe(true);
  });
});

describe('shadcn-select pointer', () => {
  test('a click opens and closes it, and keeps focus on the trigger', async () => {
    const page = await mount(select());

    await click(button(page));
    expect(isOpen(page)).toBe(true);
    expect(deepActiveElement()).toBe(button(page));
    expect(active(page)).toBe(null);

    await click(button(page));
    expect(isOpen(page)).toBe(false);
  });

  test('the pointer highlights, and a click chooses', async () => {
    const page = await mount(select());
    await click(button(page));
    await still(get(page, 'shadcn-select-content'));
    const banana = get(page, 'shadcn-select-item[value="banana"]');

    const box = banana.getBoundingClientRect();
    await movePointer(box.x + 10, box.y + box.height / 2);
    await settle();
    expect(active(page)).toBe('Banana');

    await click(banana);
    expect(element(page).value).toBe('banana');
    expect(isOpen(page)).toBe(false);
    expect(deepActiveElement()).toBe(button(page));
  });

  test('a finger highlights what it presses, until it scrolls', async () => {
    const page = await mount(select('value="apple"'));
    await click(button(page));
    await still(get(page, 'shadcn-select-content'));
    const pear = get(page, 'shadcn-select-item[value="pear"]');
    const { x, y } = pear.getBoundingClientRect();
    expect(active(page)).toBe('Apple');

    finger(pear, 'pointerdown', x + 5, y + 5);
    expect(active(page)).toBe('Pear');
    finger(pear, 'pointercancel', x + 5, y + 5);

    expect(active(page)).toBe('Apple');
    expect(isOpen(page)).toBe(true);
  });

  test('a disabled option cannot be chosen', async () => {
    const page = await mount(select());
    await click(button(page));

    await userEvent.click(get(page, 'shadcn-select-item[value="grapes"]'), { force: true });
    await settle();

    expect(element(page).value).toBe('');
  });

  test('is as wide as the trigger, or as its longest option needs', async () => {
    const wide = await mount(`<div style="width: 480px">${select('style="display: block"')}</div>`);
    await click(button(wide));
    expect(popup(wide).offsetWidth).toBe(button(wide).offsetWidth);
    await cleanup();

    const narrow = await mount(select('style="width: 90px"', item('long', 'An option with a good deal to say for itself')));
    await click(button(narrow));
    expect(popup(narrow).offsetWidth).toBeGreaterThan(250);
    expect(popup(narrow).scrollWidth).toBe(popup(narrow).clientWidth);
  });

  test('a press outside closes it', async () => {
    const page = await mount(`${select()}<p style="margin-top: 20rem">Elsewhere</p>`);
    await click(button(page));

    await click(get(page, 'p'));

    expect(isOpen(page)).toBe(false);
  });

  test('is not clipped by a parent with overflow hidden', async () => {
    const page = await mount(`<div style="height: 40px; overflow: hidden">${select()}</div>`);

    await click(button(page));

    expect(isHittable(get(page, 'shadcn-select-item[value="pear"]'))).toBe(true);
  });

  test('a long list has arrows that scroll it while the pointer is on them', async () => {
    const many = Array.from({ length: 40 }, (_, index) => item(`${index}`, `Option ${index}`)).join('');
    const page = await mount(select('', many));
    await click(button(page));
    const content = get(page, 'shadcn-select-content');
    const up = part(content, 'scroll-up-button');
    const down = part(content, 'scroll-down-button');
    const viewport = part(content, 'viewport');
    expect([up.hidden, down.hidden]).toEqual([true, false]);

    await still(content);
    const box = down.getBoundingClientRect();
    await movePointer(box.x + box.width / 2, box.y + box.height / 2);

    // Frames are slow on a busy machine.
    await expect.poll(() => down.hidden, { timeout: 10000 }).toBe(true);
    expect(up.hidden).toBe(false);
    expect(viewport.scrollTop).toBeGreaterThan(0);
  });

  test('opens above the trigger at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 8px; left: 8px">${select()}</div>`);

    await click(button(page));

    expect(popup(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(button(page).getBoundingClientRect().top);
  });

  test('a list too long for either side stays with the trigger and scrolls', async () => {
    const many = Array.from({ length: 80 }, (_, index) => item(`${index}`, `Option ${index}`)).join('');
    const page = await mount(`<div style="position: fixed; top: 45vh; left: 8px">${select('', many)}</div>`);

    await click(button(page));
    await still(get(page, 'shadcn-select-content'));

    const list = popup(page).getBoundingClientRect();
    const trigger = button(page).getBoundingClientRect();
    expect(list.top).toBeGreaterThanOrEqual(trigger.bottom);
    expect(list.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(Math.abs(list.left - trigger.left)).toBeLessThan(8);
  });

  test('in right to left, the check is at the left and the list lines up', async () => {
    const page = await mount(`<div dir="rtl">${select('value="apple"')}</div>`);

    await click(button(page));

    const chosen = get(page, 'shadcn-select-item[value="apple"]');
    const check = part(chosen, 'indicator').getBoundingClientRect();
    const row = part(chosen, 'item').getBoundingClientRect();
    expect(check.left - row.left).toBeLessThan(row.right - check.right);
  });
});

describe('shadcn-select events', () => {
  test('a choice fires the cancelable event first, then input, change and the old event', async () => {
    const page = await mount(select());
    const events = record(page, 'select-value-change', 'input', 'change', 'select-change', 'select-open-change');
    await focusTrigger(page);

    await press('{Enter}{Enter}');

    expect(events.map(([name]) => name)).toEqual([
      'select-open-change',
      'select-value-change',
      'input',
      'change',
      'select-change',
      'select-open-change',
    ]);
    expect(events[0]![1]).toEqual({ open: true, reason: 'trigger-press' });
    expect(events[1]![1]).toEqual({ value: 'apple', values: ['apple'] });
    expect(events[4]![1]).toEqual({ value: 'apple', label: 'Apple' });
    expect(events[5]![1]).toEqual({ open: false, reason: 'item-press' });
  });

  test('preventDefault refuses the new value', async () => {
    const page = await mount(select('value="pear"'));
    element(page).addEventListener('select-value-change', (event) => {
      expect(element(page).value).toBe('pear');
      event.preventDefault();
    });
    const events = record(page, 'change', 'select-change');
    await focusTrigger(page);

    await press('{Enter}{Home}{Enter}');

    expect(element(page).value).toBe('pear');
    expect(events).toEqual([]);
  });

  test('preventDefault refuses to open', async () => {
    const page = await mount(select());
    element(page).addEventListener('select-open-change', (event) => event.preventDefault());

    await click(button(page));

    expect(isOpen(page)).toBe(false);
    expect(element(page).open).toBe(false);
  });

  test('a script that sets value or open fires nothing', async () => {
    const page = await mount(select());
    const events = record(page, 'select-value-change', 'input', 'change', 'select-change', 'select-open-change');

    element(page).value = 'pear';
    element(page).open = true;
    await settle();
    expect(isOpen(page)).toBe(true);
    element(page).open = false;
    await settle();

    expect(events).toEqual([]);
  });

  test('the old select-toggle event still opens and closes it', async () => {
    const page = await mount(select());
    const trigger = get(page, 'shadcn-select-trigger');

    trigger.dispatchEvent(new CustomEvent('select-toggle', { bubbles: true, composed: true }));
    await settle();
    expect(isOpen(page)).toBe(true);
  });
});

describe('shadcn-select in a form', () => {
  const form = (attributes = '', items = fruit) =>
    mount(`<form><fieldset><label for="s">Fruit</label><shadcn-select id="s" name="fruit" ${attributes}>
      <shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>${items}</shadcn-select-content>
    </shadcn-select></fieldset><button type="reset">Reset</button></form>`);
  const data = (page: Element) => [...new FormData(get<HTMLFormElement>(page, 'form'))];

  test('submits its value, and resets to the value attribute', async () => {
    const page = await form('value="pear"');
    expect(data(page)).toEqual([['fruit', 'pear']]);

    element(page).value = 'apple';
    await settle();
    expect(data(page)).toEqual([['fruit', 'apple']]);

    await click(get(page, 'button'));
    expect(element(page).value).toBe('pear');
    expect(data(page)).toEqual([['fruit', 'pear']]);
    expect(shown(page)).toBe('Pear');
  });

  test('submits an empty string when nothing is chosen', async () => {
    const page = await form();

    expect(data(page)).toEqual([['fruit', '']]);
  });

  test('required blocks the form until something is chosen', async () => {
    const page = await form('required');
    const native = get<HTMLFormElement>(page, 'form');

    expect(element(page).validity.valueMissing).toBe(true);
    expect(element(page).validationMessage).not.toBe('');
    expect(native.checkValidity()).toBe(false);
    expect(button(page).getAttribute('aria-required')).toBe('true');
    expect(button(page).getAttribute('aria-invalid')).toBe(null);

    await focusTrigger(page);
    await press('{Enter}{Enter}');

    expect(element(page).validity.valid).toBe(true);
    expect(native.checkValidity()).toBe(true);
  });

  test('an option with an empty value counts as missing', async () => {
    const page = await form('required', item('', 'None') + fruit);
    await focusTrigger(page);

    await press('{Enter}{Enter}');

    expect(shown(page)).toBe('None');
    expect(element(page).validity.valueMissing).toBe(true);
  });

  test('setCustomValidity makes it invalid with that message', async () => {
    const page = await form('value="pear"');

    element(page).setCustomValidity('Out of season.');

    expect(element(page).validity.customError).toBe(true);
    expect(element(page).validationMessage).toBe('Out of season.');

    element(page).setCustomValidity('');
    expect(element(page).validity.valid).toBe(true);
  });

  test('a disabled fieldset disables it and closes it', async () => {
    const page = await form('value="pear"');
    element(page).open = true;
    await settle();

    get<HTMLFieldSetElement>(page, 'fieldset').disabled = true;
    await settle();

    expect(button(page).disabled).toBe(true);
    expect(element(page).open).toBe(false);
    expect(data(page)).toEqual([]);
  });

  test('multiple submits every value in the order of the options', async () => {
    const page = await form('multiple');
    await focusTrigger(page);

    await press('{Enter}{End}{Enter}{Home}{Enter}');

    expect(isOpen(page)).toBe(true);
    expect(element(page).values).toEqual(['apple', 'pear']);
    expect(element(page).value).toBe('apple');
    expect(data(page)).toEqual([
      ['fruit', 'apple'],
      ['fruit', 'pear'],
    ]);
    expect(shown(page)).toBe('Apple, Pear');

    await press('{Enter}');
    expect(element(page).values).toEqual(['pear']);
  });

  test('multiple takes its values as JSON, resets to them, and is required', async () => {
    const page = await form(`multiple required values='["banana","pear"]'`);
    expect(shown(page)).toBe('Banana, Pear');
    await click(button(page));
    expect(get(page, 'shadcn-select-content').getAttribute('aria-multiselectable')).toBe('true');
    const chosen = (await accessibleNodes(page)).filter((node) => node.role === 'option' && node.selected);
    expect(chosen.map((node) => node.name)).toEqual(['Banana', 'Pear']);
    await press('{Escape}');

    element(page).values = [];
    await settle();
    expect(data(page)).toEqual([]);
    expect(element(page).validity.valueMissing).toBe(true);

    await click(get(page, 'button[type="reset"]'));
    expect(element(page).values).toEqual(['banana', 'pear']);
  });

  test('restores a state the browser hands back', async () => {
    const page = await form();

    element(page).formStateRestoreCallback('banana');
    await settle();

    expect(element(page).value).toBe('banana');
  });
});

describe('shadcn-select options that change', () => {
  test('a value set before its option shows once the option is there', async () => {
    const page = await mount(select('value="mango"', ''));
    expect(shown(page)).toBe('Select an option');
    expect(element(page).value).toBe('mango');

    get(page, 'shadcn-select-content').insertAdjacentHTML('beforeend', item('mango', 'Mango'));
    await settle();

    expect(shown(page)).toBe('Mango');
    expect(get(page, 'shadcn-select-item').getAttribute('aria-selected')).toBe('true');
  });

  test('added, renamed and removed options are followed while open', async () => {
    const page = await mount(select('value="apple"', item('apple', 'Apple') + item('pear', 'Pear')));
    await focusTrigger(page);
    await press('{Enter}{End}');

    get(page, 'shadcn-select-content').insertAdjacentHTML('beforeend', item('plum', 'Plum'));
    await settle();
    await press('{ArrowDown}');
    expect(active(page)).toBe('Plum');

    get(page, 'shadcn-select-item[value="plum"]').remove();
    await settle();
    expect(active(page)).toBe(null);
    await press('{ArrowDown}');
    expect(active(page)).toBe('Apple');

    get(page, 'shadcn-select-item[value="apple"]').textContent = 'Green apple';
    await settle();
    expect(shown(page)).toBe('Green apple');
  });

  test('shadcn-select-value shows its own text until there is a choice', async () => {
    const page = await mount(select('', fruit, '<shadcn-select-value>Choose a fruit</shadcn-select-value>'));
    const value = get(page, 'shadcn-select-value');
    expect((await accessibleNodes(page)).length).toBeGreaterThan(0);
    expect(value.shadowRoot!.querySelector('slot')).not.toBeNull();

    element(page).value = 'pear';
    await settle();

    expect(value.shadowRoot!.textContent).toBe('Pear');
  });

  test('a moved select still opens and chooses', async () => {
    const page = await mount(`<div id="a">${select()}</div><div id="b"></div>`);
    get(page, '#b').append(element(page));
    await settle();

    await click(button(page));
    await click(get(page, 'shadcn-select-item[value="banana"]'));

    expect(element(page).value).toBe('banana');
  });
});

describe('shadcn-select in a dialog', () => {
  test('Escape closes the list and then the dialog', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content aria-label="Settings">${select()}</shadcn-dialog-content>
      </shadcn-dialog>`);
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    await click(button(page));
    expect(isHittable(get(page, 'shadcn-select-item[value="banana"]'))).toBe(true);

    await press('{Escape}');
    expect([element(page).open, dialog.open]).toEqual([false, true]);

    await press('{Escape}');
    expect(dialog.open).toBe(false);
  });
});

test('shadcn-select-value-change carries the detail type', () => {
  const detail: SelectValueChangeDetail = { value: 'a', values: ['a'] };
  expect(detail.values).toHaveLength(1);
});

test('Tab moves past the list of a long popup that is closing', async () => {
  const many = Array.from({ length: 40 }, (_, n) => item(`n${n}`, `Item ${n}`)).join('');
  const page = await mount(`${select('', many)}<button>Next</button>`);
  await focusTrigger(page);
  await press('{ArrowDown}');

  await press('{Tab}');

  expect(deepActiveElement()).toBe(get(page, 'button'));
});
