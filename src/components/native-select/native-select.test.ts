import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { NativeSelect } from './native-select.js';

const options = `
  <option value="lit">Lit</option>
  <option value="vue">Vue</option>
`;
const host = (page: Element) => get<NativeSelect>(page, 'shadcn-native-select');
const inner = (page: Element) => part<HTMLSelectElement>(host(page), 'select');
const data = (page: Element) => new FormData(get<HTMLFormElement>(page, 'form')).getAll('library');
const reset = async (page: Element) => {
  get<HTMLFormElement>(page, 'form').reset();
  await settle();
};
const inForm = (attributes = '', children = options) =>
  mount(`<form><shadcn-native-select name="library" ${attributes}>${children}</shadcn-native-select></form>`);

async function choose(page: Element, value: string): Promise<void> {
  await userEvent.selectOptions(inner(page), value);
  await settle();
}

describe('shadcn-native-select in a form', () => {
  test('the selected option is part of the form data', async () => {
    const page = await inForm('value="vue"');

    expect(data(page)).toEqual(['vue']);
    expect(host(page).value).toBe('vue');
  });

  test('without a value it takes the selected option, or the first', async () => {
    const first = await inForm();
    expect(data(first)).toEqual(['lit']);
    expect(host(first).value).toBe('lit');

    const selected = await inForm('', '<option value="a">A</option><option value="b" selected>B</option>');
    expect(host(selected).value).toBe('b');
  });

  test('submits what the user chooses and fires input, change and select-change', async () => {
    const page = await inForm();
    const events: string[] = [];
    for (const name of ['input', 'change', 'select-change']) {
      host(page).addEventListener(name, (event) =>
        events.push(name === 'select-change' ? `${name}:${(event as CustomEvent).detail.value}` : name),
      );
    }

    await choose(page, 'vue');

    expect(data(page)).toEqual(['vue']);
    expect(host(page).value).toBe('vue');
    expect(events).toEqual(['input', 'change', 'select-change:vue']);
  });

  test.each([
    ['its value attribute', 'value="vue"', options, 'vue'],
    ['the selected option', '', '<option value="lit">Lit</option><option value="vue" selected>Vue</option>', 'vue'],
    ['the first option', '', options, 'lit'],
  ])('a reset goes back to %s', async (_case, attributes, children, expected) => {
    const page = await inForm(attributes, children);
    await choose(page, expected === 'vue' ? 'lit' : 'vue');

    await reset(page);

    expect(host(page).value).toBe(expected);
    expect(data(page)).toEqual([expected]);
  });

  test('a script sets the value without events', async () => {
    const page = await inForm();
    const change = vi.fn();
    host(page).addEventListener('change', change);
    host(page).addEventListener('input', change);

    host(page).value = 'vue';

    expect(data(page)).toEqual(['vue']);
    expect(inner(page).value).toBe('vue');
    expect(change).not.toHaveBeenCalled();
  });

  test('required with a placeholder option blocks the form until something is chosen', async () => {
    const page = await inForm('required', `<option value="">Choose</option>${options}`);
    const form = get<HTMLFormElement>(page, 'form');

    expect(form.checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).hasAttribute('aria-invalid')).toBe(false);

    await choose(page, 'lit');
    expect(form.checkValidity()).toBe(true);
  });

  test('a disabled fieldset disables it and leaves it out', async () => {
    const page = await mount(
      `<form><fieldset disabled><shadcn-native-select name="library">${options}</shadcn-native-select></fieldset></form>`,
    );

    expect(inner(page).disabled).toBe(true);
    expect(data(page)).toEqual([]);
  });

  test('a disabled option is not submitted', async () => {
    const page = await inForm('value="vue"', '<option value="vue" disabled>Vue</option>');

    expect(data(page)).toEqual([]);
  });
});

describe('shadcn-native-select options', () => {
  test('keeps groups and disabled options', async () => {
    const page = await inForm(
      '',
      '<optgroup label="Web"><option value="lit">Lit</option><option value="no" disabled>No</option></optgroup>',
    );
    const group = inner(page).querySelector('optgroup')!;

    expect(group.label).toBe('Web');
    expect([...group.querySelectorAll('option')].map((option) => [option.value, option.disabled])).toEqual([
      ['lit', false],
      ['no', true],
    ]);
  });

  test('follows options added, renamed and removed later, keeping the choice', async () => {
    const page = await inForm();
    await choose(page, 'vue');

    host(page).insertAdjacentHTML('afterbegin', '<option value="react">React</option>');
    get(page, 'option[value="vue"]').textContent = 'Vue 3';
    await settle();
    expect([...inner(page).options].map((option) => option.text)).toEqual(['React', 'Lit', 'Vue 3']);
    expect(host(page).value).toBe('vue');
    expect(data(page)).toEqual(['vue']);

    get(page, 'option[value="vue"]').remove();
    await settle();
    expect(host(page).value).toBe('react');
    expect(data(page)).toEqual(['react']);
  });

  test('a value set before its option arrives is selected when it does', async () => {
    const page = await inForm('value="svelte"');
    expect(host(page).value).toBe('');
    expect(data(page)).toEqual([]);

    host(page).insertAdjacentHTML('beforeend', '<option value="svelte">Svelte</option>');
    await settle();

    expect(host(page).value).toBe('svelte');
    expect(data(page)).toEqual(['svelte']);
  });

  test('a script can add an option and select it in one go', async () => {
    const page = await inForm();

    host(page).append(new Option('Svelte', 'svelte'));
    host(page).value = 'svelte';

    expect(host(page).value).toBe('svelte');
    expect(data(page)).toEqual(['svelte']);
  });

  test('a changed selected attribute counts until the user chooses', async () => {
    const page = await inForm();

    get(page, 'option[value="vue"]').setAttribute('selected', '');
    await settle();

    expect(host(page).value).toBe('vue');
  });
});

describe('shadcn-native-select look and names', () => {
  test('is named by a shadcn-label, which focuses it', async () => {
    const page = await mount(
      `<shadcn-label for="s">Library</shadcn-label><shadcn-native-select id="s">${options}</shadcn-native-select>`,
    );

    expect(await accessibleNames(page, 'combobox')).toEqual(['Library']);
    await click(get(page, 'shadcn-label'));
    expect(deepActiveElement()).toBe(inner(page));
  });

  test('has two sizes and is only as wide as it needs', async () => {
    const page = await mount(`
      <shadcn-native-select aria-label="One">${options}</shadcn-native-select>
      <shadcn-native-select aria-label="Two" size="sm">${options}</shadcn-native-select>
    `);
    const [normal, small] = [...page.querySelectorAll('shadcn-native-select')].map((select) =>
      part(select, 'select').getBoundingClientRect(),
    );

    expect([normal.height, small.height]).toEqual([32, 28]);
    expect(normal.width).toBeLessThan(200);
  });

  test('puts its icon at the end of the text in both directions', async () => {
    const page = await mount(`
      <shadcn-native-select aria-label="One">${options}</shadcn-native-select>
      <shadcn-native-select aria-label="Two" dir="rtl">${options}</shadcn-native-select>
    `);
    const sides = [...page.querySelectorAll('shadcn-native-select')].map((select) => {
      const box = part(select, 'select').getBoundingClientRect();
      const icon = part(select, 'icon').getBoundingClientRect();
      return icon.left - box.left > box.right - icon.right ? 'right' : 'left';
    });

    expect(sides).toEqual(['right', 'left']);
  });

  test('has no accessibility violations', async () => {
    const page = await mount(`
      <shadcn-native-select aria-label="One">${options}</shadcn-native-select>
      <shadcn-native-select aria-label="Two" disabled>${options}</shadcn-native-select>
      <shadcn-native-select aria-label="Three" aria-invalid="true">${options}</shadcn-native-select>
    `);

    expect(await axeViolations(page)).toEqual([]);
  });
});
