import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { Radio, RadioGroup } from './radio-group.js';

const group = (page: Element) => get<RadioGroup>(page, 'shadcn-radio-group');
const radio = (page: Element, value: string) => get<Radio>(page, `shadcn-radio[value="${value}"]`);
const dot = (page: Element, value: string) => part(radio(page, value), 'radio');
const form = (page: Element) => get<HTMLFormElement>(page, 'form');
const data = (page: Element) => [...new FormData(form(page))];
const checked = (page: Element) =>
  [...page.querySelectorAll<Radio>('shadcn-radio')].filter((each) => each.checked).map((each) => each.value);
const focused = () => (deepActiveElement()?.getRootNode() as ShadowRoot | undefined)?.host.getAttribute('value');

function heard(target: EventTarget, names = ['input', 'change']) {
  const events: string[] = [];
  for (const name of names) target.addEventListener(name, () => events.push(name));
  return events;
}

const sizes = (attributes = '') => `
  <shadcn-radio-group name="size" aria-label="Size" ${attributes}>
    <shadcn-radio value="small">Small</shadcn-radio>
    <shadcn-radio value="medium">Medium</shadcn-radio>
    <shadcn-radio value="large">Large</shadcn-radio>
  </shadcn-radio-group>`;

const inForm = (attributes = '') => `<form>${sizes(attributes)}<button>Save</button></form>`;

describe('shadcn-radio-group in a form', () => {
  test('the selected value is part of the form data', async () => {
    const page = await mount(`
      <form>
        <shadcn-radio-group name="size" value="large">
          <shadcn-radio value="small"></shadcn-radio>
          <shadcn-radio value="large"></shadcn-radio>
        </shadcn-radio-group>
      </form>
    `);

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('size')).toEqual(['large']);
  });

  test('is submitted once, and not at all with nothing selected', async () => {
    const page = await mount(inForm());
    expect(data(page)).toEqual([]);

    await click(dot(page, 'medium'));

    expect(data(page)).toEqual([['size', 'medium']]);
  });

  test('follows a value set by a script', async () => {
    const page = await mount(inForm());

    group(page).value = 'small';
    expect(data(page)).toEqual([['size', 'small']]);
    await settle();
    expect(checked(page)).toEqual(['small']);

    radio(page, 'large').checked = true;
    await settle();
    expect(group(page).value).toBe('large');
    expect(checked(page)).toEqual(['large']);
  });

  test('a reset goes back to the value attribute', async () => {
    const page = await mount(inForm('value="small"'));
    await click(dot(page, 'large'));

    form(page).reset();
    await settle();

    expect(data(page)).toEqual([['size', 'small']]);
    expect(checked(page)).toEqual(['small']);
  });

  test('a checked radio is the default where the group has no value', async () => {
    const page = await mount(`
      <form><shadcn-radio-group name="n" aria-label="N">
        <shadcn-radio value="a">A</shadcn-radio><shadcn-radio value="b" checked>B</shadcn-radio>
      </shadcn-radio-group></form>`);
    expect(data(page)).toEqual([['n', 'b']]);

    await click(dot(page, 'a'));
    form(page).reset();
    await settle();

    expect(data(page)).toEqual([['n', 'b']]);
  });

  test('takes back the value the browser saved', async () => {
    const page = await mount(inForm());

    (group(page) as RadioGroup & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('large');
    await settle();

    expect(data(page)).toEqual([['size', 'large']]);
  });

  test('when required it blocks the form until something is selected', async () => {
    const page = await mount(inForm('required'));
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);

    expect(group(page).validity.valueMissing).toBe(true);
    expect(group(page).validationMessage).not.toBe('');
    expect(group(page).hasAttribute('aria-invalid')).toBe(false);

    await click(get(page, 'button'));
    expect(submit).not.toHaveBeenCalled();
    expect(dot(page, 'small').getAttribute('aria-invalid')).toBe('true');
    // As with native radios, the browser takes the user to the first one.
    expect(focused()).toBe('small');

    await click(dot(page, 'small'));
    await click(get(page, 'button'));
    expect(submit).toHaveBeenCalledOnce();
    expect(dot(page, 'small').hasAttribute('aria-invalid')).toBe(false);
  });

  test('a disabled fieldset disables every radio and leaves it out', async () => {
    const page = await mount(`<form><fieldset disabled>${sizes('value="small"')}</fieldset></form>`);

    dot(page, 'large').click();
    radio(page, 'large').click();
    await settle();

    expect(data(page)).toEqual([]);
    expect(checked(page)).toEqual(['small']);
    const radios = (await accessibleNodes(page)).filter((node) => node.role === 'radio');
    expect(radios.map((node) => node.disabled)).toEqual([true, true, true]);
  });

  test('a disabled group does the same', async () => {
    const page = await mount(inForm('value="small" disabled'));

    radio(page, 'large').click();
    await settle();

    expect(data(page)).toEqual([]);
    expect(checked(page)).toEqual(['small']);
  });

  test('radios added later take part', async () => {
    const page = await mount(inForm('value="huge"'));
    expect(data(page)).toEqual([]);

    group(page).insertAdjacentHTML('beforeend', '<shadcn-radio value="huge">Huge</shadcn-radio>');
    await settle();

    expect(data(page)).toEqual([['size', 'huge']]);
    expect(checked(page)).toEqual(['huge']);
  });
});

describe('shadcn-radio-group names', () => {
  const names = async (markup: string) => accessibleNames(await mount(markup), 'radiogroup');
  const inner = '<shadcn-radio value="a">A</shadcn-radio>';

  test.each([
    ['aria-label', `<shadcn-radio-group aria-label="Plan">${inner}</shadcn-radio-group>`],
    ['aria-labelledby', `<h2 id="h">Plan</h2><shadcn-radio-group aria-labelledby="h">${inner}</shadcn-radio-group>`],
    ['a label', `<label for="g">Plan</label><shadcn-radio-group id="g">${inner}</shadcn-radio-group>`],
    ['a shadcn-label', `<shadcn-label for="g">Plan</shadcn-label><shadcn-radio-group id="g">${inner}</shadcn-radio-group>`],
    ['a fieldset legend', `<fieldset><legend>Plan</legend><shadcn-radio-group>${inner}</shadcn-radio-group></fieldset>`],
    [
      'aria-label over a legend',
      `<fieldset><legend>Other</legend><shadcn-radio-group aria-label="Plan">${inner}</shadcn-radio-group></fieldset>`,
    ],
  ])('the group is named by %s', async (_, markup) => {
    expect(await names(markup)).toEqual(['Plan']);
  });

  test('radios are named by their text, a label or aria-label', async () => {
    const page = await mount(`
      <shadcn-radio-group aria-label="Plan">
        <shadcn-radio value="a">Text</shadcn-radio>
        <shadcn-radio value="b" id="b"></shadcn-radio><shadcn-label for="b">Shadcn label</shadcn-label>
        <label><shadcn-radio value="c"></shadcn-radio> Native label</label>
        <shadcn-radio value="d" aria-label="Aria label"></shadcn-radio>
      </shadcn-radio-group>`);

    expect(await accessibleNames(page, 'radio')).toEqual(['Text', 'Shadcn label', 'Native label', 'Aria label']);
  });

  test('a label of the group focuses it without selecting', async () => {
    const page = await mount(`<shadcn-label for="g">Size</shadcn-label>${sizes('id="g"')}`);

    await click(get(page, 'shadcn-label'));

    expect(focused()).toBe('small');
    expect(checked(page)).toEqual([]);
  });
});

describe('shadcn-radio-group keys and presses', () => {
  const around = (attributes = '') =>
    mount(`<button id="before">Before</button>${sizes(attributes)}<button id="after">After</button>`);

  test('is one Tab stop, on the selected radio or the first', async () => {
    const page = await around();
    get(page, '#before').focus();

    await press('{Tab}');
    expect(focused()).toBe('small');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#after'));

    group(page).value = 'large';
    await settle();
    await press('{Shift>}{Tab}{/Shift}');
    expect(focused()).toBe('large');
  });

  test('arrows move, select and wrap, with input and change', async () => {
    const page = await around();
    const events = heard(page);
    dot(page, 'small').focus();

    for (const [key, value] of [
      ['{ArrowDown}', 'medium'],
      ['{ArrowRight}', 'large'],
      ['{ArrowDown}', 'small'],
      ['{ArrowUp}', 'large'],
      ['{ArrowLeft}', 'medium'],
    ]) {
      await press(key);
      expect([focused(), group(page).value]).toEqual([value, value]);
    }
    expect(events).toEqual(Array(5).fill(['input', 'change']).flat());
  });

  test('right to left, the Left arrow goes on and the Right arrow back', async () => {
    const page = await mount(`<div dir="rtl">${sizes('orientation="horizontal"')}</div>`);
    dot(page, 'small').focus();

    await press('{ArrowLeft}');
    expect(group(page).value).toBe('medium');
    await press('{ArrowRight}');
    expect(group(page).value).toBe('small');
  });

  test('disabled radios are skipped, and are never the Tab stop', async () => {
    const page = await mount(`
      <button id="before">Before</button>
      <shadcn-radio-group aria-label="N">
        <shadcn-radio value="a" disabled>A</shadcn-radio>
        <shadcn-radio value="b">B</shadcn-radio>
        <shadcn-radio value="c" disabled>C</shadcn-radio>
        <shadcn-radio value="d">D</shadcn-radio>
      </shadcn-radio-group>`);
    get(page, '#before').focus();

    await press('{Tab}');
    expect(focused()).toBe('b');
    await press('{ArrowDown}');
    expect(focused()).toBe('d');
    await press('{ArrowDown}');
    expect(focused()).toBe('b');
  });

  test('Space selects the focused radio', async () => {
    const page = await around();
    dot(page, 'small').focus();

    await press(' ');

    expect(group(page).value).toBe('small');
  });

  test('Enter presses the submit button and selects nothing', async () => {
    const page = await mount(inForm());
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);
    dot(page, 'small').focus();

    await press('{Enter}');

    expect(submit).toHaveBeenCalledOnce();
    expect(group(page).value).toBe('');
  });

  test('a click on a radio or its text selects it once', async () => {
    const page = await mount(sizes());
    const events = heard(page, ['click', 'input', 'change', 'radio-change', 'radio-group-change']);

    await click(part(radio(page, 'large'), 'label'));
    await click(dot(page, 'large'));

    expect(checked(page)).toEqual(['large']);
    expect(events.filter((event) => event !== 'click')).toEqual([
      'radio-change',
      'input',
      'change',
      'radio-group-change',
    ]);
    expect(events.filter((event) => event === 'click')).toHaveLength(2);
  });

  test('the deprecated events carry the value', async () => {
    const page = await mount(sizes());
    const details: unknown[] = [];
    for (const name of ['radio-change', 'radio-group-change']) {
      page.addEventListener(name, (event) => details.push((event as CustomEvent).detail));
    }

    await click(dot(page, 'medium'));

    expect(details).toEqual([{ value: 'medium', checked: true }, { value: 'medium' }]);
  });

  test('a script changing the value fires nothing', async () => {
    const page = await mount(sizes());
    const events = heard(page, ['input', 'change', 'radio-change', 'radio-group-change']);

    group(page).value = 'small';
    radio(page, 'large').checked = true;
    await settle();

    expect(events).toEqual([]);
  });
});

describe('shadcn-radio-group looks', () => {
  test('horizontal lays the radios in a row', async () => {
    const page = await mount(sizes('orientation="horizontal"'));
    const [first, second] = page.querySelectorAll('shadcn-radio');

    expect(second.getBoundingClientRect().y).toBe(first.getBoundingClientRect().y);
  });

  test('axe finds nothing in light or dark, in any state', async () => {
    const page = await mount(`
      ${sizes('value="medium"')}
      <shadcn-radio-group aria-label="Off" disabled value="a"><shadcn-radio value="a">A</shadcn-radio></shadcn-radio-group>
      <shadcn-radio-group aria-label="Wrong" aria-invalid="true"><shadcn-radio value="a">A</shadcn-radio></shadcn-radio-group>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
