import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  settle,
} from '../../../test/helpers.js';
import '../input/index.js';
import '../input-group/index.js';
import '../label/index.js';
import '../native-select/index.js';
import '../radio-group/index.js';
import '../textarea/index.js';
import './index.js';
import type { FieldError } from './field.js';

const nodes = async (page: Element, role: string) =>
  (await accessibleNodes(page)).filter((node) => node.role === role);
/** Name and description of the only node with `role`. */
async function said(page: Element, role = 'textbox'): Promise<[string, string]> {
  const [node, ...rest] = await nodes(page, role);
  expect(rest).toEqual([]);
  return [node!.name, node!.description];
}
const box = (element: Element) => element.getBoundingClientRect();

const controls = [
  ['a native input', 'textbox', '<input>'],
  ['a shadcn-input', 'textbox', '<shadcn-input></shadcn-input>'],
  ['a shadcn-textarea', 'textbox', '<shadcn-textarea></shadcn-textarea>'],
  ['a shadcn-native-select', 'combobox', '<shadcn-native-select><option>One</option></shadcn-native-select>'],
  ['an input in an input group', 'textbox', '<shadcn-input-group><shadcn-input></shadcn-input></shadcn-input-group>'],
] as const;

describe.each(controls)('shadcn-field around %s', (_case, role, control) => {
  test('its label, description and error name and describe the control', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-field-label>Email</shadcn-field-label>
        ${control}
        <shadcn-field-description>Work address.</shadcn-field-description>
        <shadcn-field-error>Required.</shadcn-field-error>
      </shadcn-field>
    `);

    expect(await said(page, role)).toEqual(['Email', 'Work address. Required.']);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('its 0.2.1 attributes do the same', async () => {
    const page = await mount(
      `<shadcn-field label="Email" helper="Work address." required>${control}</shadcn-field>`,
    );

    expect(await said(page, role)).toEqual(['Email', 'Work address.']);

    get(page, 'shadcn-field').setAttribute('error', 'Required.');
    await settle();
    // 0.2.1 hid the helper while there was an error.
    expect(await said(page, role)).toEqual(['Email', 'Required.']);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('clicking the label focuses the control', async () => {
    const page = await mount(`<shadcn-field><shadcn-field-label>Email</shadcn-field-label>${control}</shadcn-field>`);

    await click(get(page, 'shadcn-field-label'));

    const focused = deepActiveElement()!;
    expect(['INPUT', 'TEXTAREA', 'SELECT']).toContain(focused.tagName);
  });
});

describe('shadcn-field', () => {
  test('its label attribute names the input inside it', async () => {
    const page = await mount('<shadcn-field label="Email"><shadcn-input></shadcn-input></shadcn-field>');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Email']);
    await click(part(get(page, 'shadcn-field'), 'label'));
    expect(hasFocusWithin(get(page, 'shadcn-input'))).toBe(true);
  });

  test('a shadcn-label pointing at the input names it', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-label for="email">Email</shadcn-label>
        <shadcn-input id="email"></shadcn-input>
      </shadcn-field>
    `);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Email']);
  });

  test('a shadcn-label or a label without for names the control too', async () => {
    const page = await mount(`
      <shadcn-field><shadcn-label>One</shadcn-label><input></shadcn-field>
      <shadcn-field><label>Two</label><input></shadcn-field>
    `);

    expect(await accessibleNames(page, 'textbox')).toEqual(['One', 'Two']);
  });

  test('its 0.2.1 slots still name and describe', async () => {
    const page = await mount(`
      <shadcn-field>
        <span slot="label">Email</span>
        <shadcn-input></shadcn-input>
        <span slot="helper">Work address.</span>
      </shadcn-field>
    `);
    expect(await said(page)).toEqual(['Email', 'Work address.']);

    get(page, 'shadcn-field').insertAdjacentHTML('beforeend', '<span slot="error">Required.</span>');
    await settle();
    expect(await said(page)).toEqual(['Email', 'Required.']);
    expect(get(page, '[slot="helper"]').checkVisibility()).toBe(false);
  });

  test('works with parts and a control added later, and lets go of one that leaves', async () => {
    const page = await mount('<shadcn-field></shadcn-field>');
    const field = get(page, 'shadcn-field');

    field.innerHTML = '<shadcn-field-label>Name</shadcn-field-label>';
    await settle();
    field.insertAdjacentHTML('beforeend', '<input id="first">');
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['Name']);

    field.insertAdjacentHTML('beforeend', '<shadcn-field-description>Full name.</shadcn-field-description>');
    await settle();
    expect(await said(page)).toEqual(['Name', 'Full name.']);

    const first = get(page, '#first');
    page.append(first);
    await settle();
    expect(first.hasAttribute('aria-labelledby')).toBe(false);
    expect(first.hasAttribute('aria-describedby')).toBe(false);
  });

  test('keeps what the page says about the control', async () => {
    const page = await mount(`
      <p id="hint">Hint.</p>
      <shadcn-field>
        <shadcn-field-label>Email</shadcn-field-label>
        <input aria-label="Address" aria-describedby="hint">
        <shadcn-field-description>Work.</shadcn-field-description>
      </shadcn-field>
    `);

    expect(await said(page)).toEqual(['Address', 'Hint. Work.']);
    get(page, 'shadcn-field-description').remove();
    await settle();
    expect(get(page, 'input').getAttribute('aria-describedby')).toBe('hint');
  });

  test('a button before the control is not taken for it', async () => {
    const page = await mount(
      '<shadcn-field label="Email"><button type="button">Help</button><input></shadcn-field>',
    );

    expect(await accessibleNames(page, 'textbox')).toEqual(['Email']);
    expect(await accessibleNames(page, 'button')).toEqual(['Help']);
  });

  test('a title names a control that nothing else names', async () => {
    const page = await mount(`
      <shadcn-field><shadcn-field-title>Volume</shadcn-field-title><input type="range"></shadcn-field>
    `);

    expect(await accessibleNames(page, 'slider')).toEqual(['Volume']);
  });

  test('mutes its label while the control is disabled', async () => {
    const page = await mount(`
      <shadcn-field><shadcn-field-label>Email</shadcn-field-label><shadcn-input disabled></shadcn-input></shadcn-field>
      <shadcn-field data-disabled="true"><shadcn-field-title>Title</shadcn-field-title></shadcn-field>
    `);

    expect(getComputedStyle(part(get(page, 'shadcn-field-label'), 'label')).opacity).toBe('0.5');
    expect(getComputedStyle(part(get(page, 'shadcn-field-title'), 'field-title')).opacity).toBe('0.5');
  });

  test('unmutes when the control is enabled again', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-field-label>Email</shadcn-field-label>
        <shadcn-input-group><shadcn-input></shadcn-input></shadcn-input-group>
      </shadcn-field>
    `);
    const opacity = (element: Element, name: string) => getComputedStyle(part(element, name)).opacity;
    const all = () => [
      opacity(get(page, 'shadcn-field-label'), 'label'),
      opacity(get(page, 'shadcn-input-group'), 'input-group'),
    ];

    get(page, 'shadcn-input').setAttribute('disabled', '');
    await expect.poll(all).toEqual(['0.5', '0.5']);

    get(page, 'shadcn-input').removeAttribute('disabled');
    await expect.poll(all).toEqual(['1', '1']);
  });

  test('comes to rest: nothing keeps writing to the page', async () => {
    const page = await mount(`
      <shadcn-field-set>
        <shadcn-field-legend>Set</shadcn-field-legend>
        <shadcn-field error="No.">
          <shadcn-field-label for="x">A</shadcn-field-label>
          <shadcn-label for="x">B</shadcn-label>
          <label for="x">C</label>
          <shadcn-input-group><input id="x" disabled><shadcn-input-group-addon>@</shadcn-input-group-addon></shadcn-input-group>
          <shadcn-field-description>D</shadcn-field-description>
          <shadcn-field-error>E</shadcn-field-error>
        </shadcn-field>
      </shadcn-field-set>
    `);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((found) => records.push(...found));
    observer.observe(page, { subtree: true, attributes: true, childList: true, characterData: true });

    await settle();
    await settle();
    observer.disconnect();

    expect(records.map((record) => record.attributeName)).toEqual([]);
    expect(await accessibleNames(page, 'textbox')).toEqual(['A B C']);
  });

  test('colours its text when invalid', async () => {
    const page = await mount(`
      <shadcn-field><shadcn-field-label>Plain</shadcn-field-label><input></shadcn-field>
      <shadcn-field data-invalid="true"><shadcn-field-label>Upstream</shadcn-field-label><input></shadcn-field>
      <shadcn-field invalid><shadcn-field-label>Property</shadcn-field-label><input></shadcn-field>
      <shadcn-field error="No."><shadcn-field-label>Attribute</shadcn-field-label><input></shadcn-field>
    `);
    const [plain, ...invalid] = [...page.querySelectorAll('shadcn-field-label')].map(
      (label) => getComputedStyle(part(label, 'label')).color,
    );

    for (const color of invalid) expect(color).not.toBe(plain);
  });
});

describe('shadcn-field-error', () => {
  const error = (page: Element) => get<FieldError>(page, 'shadcn-field-error');
  const field = `
    <shadcn-field>
      <shadcn-field-label>Password</shadcn-field-label>
      <input>
      <shadcn-field-error></shadcn-field-error>
    </shadcn-field>
  `;

  test('is an alert that is linked only while it has content, and takes no room without', async () => {
    const page = await mount(field);
    const height = box(get(page, 'shadcn-field')).height;
    expect(await nodes(page, 'alert')).toHaveLength(1);
    expect(get(page, 'input').hasAttribute('aria-describedby')).toBe(false);
    error(page).hidden = true;
    await settle();
    expect(box(get(page, 'shadcn-field')).height).toBeCloseTo(height, 0);
    error(page).hidden = false;

    error(page).textContent = 'Too short.';
    await settle();
    expect(await said(page)).toEqual(['Password', 'Too short.']);
    expect(box(get(page, 'shadcn-field')).height).toBeGreaterThan(height + 15);

    error(page).textContent = '';
    await settle();
    expect(await said(page)).toEqual(['Password', '']);
    expect(box(get(page, 'shadcn-field')).height).toBeCloseTo(height, 0);
  });

  test('lists several errors, once each', async () => {
    const page = await mount(field);

    error(page).errors = [{ message: 'Too short.' }, { message: 'Needs a digit.' }, { message: 'Too short.' }, undefined];
    await settle();

    expect(await nodes(page, 'listitem')).toHaveLength(2);
    expect((await said(page))[1].replace(/\s+/g, ' ').trim()).toMatch(/^Too short\. ?Needs a digit\.$/);
  });

  test('shows one error as text, and clears', async () => {
    const page = await mount(field);

    error(page).errors = [{ message: 'Too short.' }];
    await settle();
    expect(await nodes(page, 'listitem')).toHaveLength(0);
    expect(await said(page)).toEqual(['Password', 'Too short.']);

    error(page).errors = [];
    await settle();
    expect(await said(page)).toEqual(['Password', '']);
  });

  test('shows its content rather than the errors', async () => {
    const page = await mount('<shadcn-field-error>Written here.</shadcn-field-error>');

    error(page).errors = [{ message: 'From the list.' }];
    await settle();

    expect(error(page).shadowRoot!.textContent).not.toContain('From the list.');
  });
});

describe('shadcn-field orientation', () => {
  const markup = (orientation: string, width: number) => `
    <shadcn-field-group style="width: ${width}px">
      <shadcn-field orientation="${orientation}">
        <shadcn-field-label>Name</shadcn-field-label>
        <input>
      </shadcn-field>
    </shadcn-field-group>
  `;
  const stacked = (page: Element) => box(get(page, 'input')).top >= box(get(page, 'shadcn-field-label')).bottom;

  test.each([
    ['vertical', 600, true],
    ['horizontal', 300, false],
    ['responsive', 300, true],
    ['responsive', 600, false],
  ])('%s at %i pixels', async (orientation, width, expected) => {
    const page = await mount(markup(orientation, width));

    expect(stacked(page)).toBe(expected);
  });

  test('horizontal follows the text direction', async () => {
    const page = await mount(`<div dir="rtl">${markup('horizontal', 300)}</div>`);

    expect(box(get(page, 'input')).left).toBeLessThan(box(get(page, 'shadcn-field-label')).left);
  });

  test('horizontal with content puts a checkbox beside the label and description', async () => {
    const page = await mount(`
      <shadcn-field orientation="horizontal">
        <input type="checkbox" id="c">
        <shadcn-field-content>
          <shadcn-field-label for="c">Sync</shadcn-field-label>
          <shadcn-field-description>Across your devices.</shadcn-field-description>
        </shadcn-field-content>
      </shadcn-field>
    `);

    expect(await said(page, 'checkbox')).toEqual(['Sync', 'Across your devices.']);
    const checkbox = box(get(page, 'input'));
    expect(box(get(page, 'shadcn-field-content')).left).toBeGreaterThanOrEqual(checkbox.right);
    expect(checkbox.top).toBeLessThan(box(get(page, 'shadcn-field-label')).bottom);
  });
});

describe('shadcn-field-label around a field', () => {
  const card = (id: string, title: string, checked = '') => `
    <shadcn-field-label for="${id}">
      <shadcn-field orientation="horizontal">
        <shadcn-field-content>
          <shadcn-field-title>${title}</shadcn-field-title>
          <shadcn-field-description>About ${title}.</shadcn-field-description>
        </shadcn-field-content>
        <input type="radio" name="plan" id="${id}" ${checked}>
      </shadcn-field>
    </shadcn-field-label>
  `;

  test('names the control by the title, checks it on a click, and shows the choice', async () => {
    const page = await mount(card('pro', 'Pro', 'checked') + card('max', 'Max'));
    const [pro, max] = [...page.querySelectorAll('shadcn-field-label')];
    const background = (label: Element) => getComputedStyle(part(label, 'label')).backgroundColor;

    expect((await nodes(page, 'radio')).map((node) => [node.name, node.description])).toEqual([
      ['Pro', 'About Pro.'],
      ['Max', 'About Max.'],
    ]);
    expect(background(pro!)).not.toBe(background(max!));
    expect(getComputedStyle(part(max!, 'label')).borderTopWidth).toBe('1px');

    await click(get(max!, 'shadcn-field-description'));

    expect(get<HTMLInputElement>(page, '#max').checked).toBe(true);
    expect(background(max!)).not.toBe(background(pro!));
    expect(await axeViolations(page)).toEqual([]);
  });

  test('shows the choice of a radio group, however it is made', async () => {
    const choice = (value: string) => `
      <shadcn-field-label>
        <shadcn-field orientation="horizontal">
          <shadcn-field-title>${value}</shadcn-field-title>
          <shadcn-radio value="${value}"></shadcn-radio>
        </shadcn-field>
      </shadcn-field-label>`;
    const page = await mount(`<shadcn-radio-group value="yearly" aria-label="Plan">${choice('monthly')}${choice('yearly')}</shadcn-radio-group>`);
    const group = get<HTMLElement & { value: string }>(page, 'shadcn-radio-group');
    const shown = () => [...page.querySelectorAll('shadcn-field-label')].map((label) => label.hasAttribute('data-checked'));
    await expect.poll(shown).toEqual([false, true]);

    group.value = 'monthly';
    await expect.poll(shown).toEqual([true, false]);

    await click([...page.querySelectorAll<HTMLElement>('shadcn-field-title')][1]);
    await expect.poll(shown).toEqual([false, true]);
  });
});

describe('shadcn-field-set', () => {
  const markup = `
    <form>
      <shadcn-field-set>
        <shadcn-field-legend>Address</shadcn-field-legend>
        <shadcn-field-description>Where we send it.</shadcn-field-description>
        <shadcn-field-group>
          <shadcn-field label="Street"><shadcn-input name="street" value="a"></shadcn-input></shadcn-field>
          <shadcn-field label="City"><input name="city" value="b" disabled></shadcn-field>
        </shadcn-field-group>
      </shadcn-field-set>
    </form>
  `;
  const data = (page: Element) => [...new FormData(get<HTMLFormElement>(page, 'form')).keys()];

  test('is a group named by its legend and described by its description', async () => {
    const page = await mount(markup);
    const group = (await nodes(page, 'group')).find((node) => node.name);

    expect(group).toMatchObject({ name: 'Address', description: 'Where we send it.' });
    expect(await axeViolations(page)).toEqual([]);
  });

  test('disables its controls, and only gives back the ones it disabled', async () => {
    const page = await mount(markup);
    const set = get(page, 'shadcn-field-set');

    set.setAttribute('disabled', '');
    await settle();
    expect(data(page)).toEqual([]);
    get(page, 'shadcn-field-group').insertAdjacentHTML('beforeend', '<input name="late">');
    await settle();
    expect(data(page)).toEqual([]);

    set.removeAttribute('disabled');
    await settle();
    expect(data(page)).toEqual(['street', 'late']);
  });

  test('keeps the legend close to what follows it', async () => {
    const page = await mount(markup);
    const gap =
      box(get(page, 'shadcn-field-description')).top - box(get(page, 'shadcn-field-legend')).bottom;

    expect(gap).toBeLessThanOrEqual(6);
  });
});

describe('shadcn-field-group and separator', () => {
  test('a separator shows its content and is a separator without it', async () => {
    const page = await mount(`
      <shadcn-field-group style="width: 300px">
        <shadcn-field label="A"><input></shadcn-field>
        <shadcn-field-separator></shadcn-field-separator>
        <shadcn-field label="B"><input></shadcn-field>
        <shadcn-field-separator>Or continue with</shadcn-field-separator>
      </shadcn-field-group>
    `);
    const [plain, worded] = [...page.querySelectorAll('shadcn-field-separator')];

    expect(await nodes(page, 'separator')).toHaveLength(2);
    expect(part(plain!, 'content').checkVisibility()).toBe(false);
    expect(part(worded!, 'content').checkVisibility()).toBe(true);
    expect(box(plain!).width).toBeCloseTo(300, 0);
    expect(await axeViolations(page)).toEqual([]);
  });
});
