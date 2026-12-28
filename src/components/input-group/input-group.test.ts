import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../field/index.js';
import '../input/index.js';
import '../label/index.js';
import '../textarea/index.js';
import './index.js';

const group = (page: Element) => part(get(page, 'shadcn-input-group'), 'input-group');
const box = (element: Element) => element.getBoundingClientRect();
const style = (element: Element) => getComputedStyle(element);
const field = (page: Element) => get(page, '[data-testid="control"]');
/** The native box inside a shadcn control. */
const native = (control: Element) =>
  control.shadowRoot?.querySelector<HTMLElement>('input, textarea') ?? (control as HTMLElement);

const controls = [
  ['shadcn-input-group-input', '<shadcn-input-group-input data-testid="control"></shadcn-input-group-input>'],
  ['shadcn-input-group-textarea', '<shadcn-input-group-textarea data-testid="control"></shadcn-input-group-textarea>'],
  ['shadcn-input', '<shadcn-input data-testid="control"></shadcn-input>'],
  ['shadcn-textarea', '<shadcn-textarea data-testid="control"></shadcn-textarea>'],
  ['a native input', '<input data-testid="control">'],
] as const;

const grouped = (content: string, attributes = '') =>
  mount(`<div style="width: 320px"><shadcn-input-group ${attributes}>${content}</shadcn-input-group></div>`);

describe('shadcn-input-group', () => {
  test('without add-ons, the input fills the group', async () => {
    const page = await grouped('<shadcn-input></shadcn-input>');

    expect(box(get(page, 'shadcn-input')).width).toBeCloseTo(group(page).clientWidth, 0);
  });

  test('draws no box for a slot that is not used', async () => {
    const page = await grouped('<shadcn-input></shadcn-input>');
    const host = get(page, 'shadcn-input-group');
    expect(part(host, 'prefix').checkVisibility()).toBe(false);
    expect(part(host, 'suffix').checkVisibility()).toBe(false);

    host.insertAdjacentHTML('beforeend', '<span slot="prefix">https://</span>');
    await settle();

    expect(part(host, 'prefix').checkVisibility()).toBe(true);
    expect(part(host, 'suffix').checkVisibility()).toBe(false);
  });

  test('keeps the 0.2.1 prefix and suffix on either side, mirrored right to left', async () => {
    const markup =
      '<span slot="suffix">.com</span><shadcn-input></shadcn-input><span slot="prefix">https://</span>';
    const page = await mount(`
      <shadcn-input-group>${markup}</shadcn-input-group>
      <shadcn-input-group dir="rtl">${markup}</shadcn-input-group>
    `);
    const [ltr, rtl] = [...page.querySelectorAll('shadcn-input-group')].map((host) =>
      ['[slot="prefix"]', 'shadcn-input', '[slot="suffix"]'].map((part) => box(get(host, part)).left),
    );

    expect(ltr![0]).toBeLessThan(ltr![1]!);
    expect(ltr![1]).toBeLessThan(ltr![2]!);
    expect(rtl![0]).toBeGreaterThan(rtl![1]!);
    expect(rtl![1]).toBeGreaterThan(rtl![2]!);
  });

  test('places inline add-ons beside the control, whatever their order in the markup', async () => {
    const page = await grouped(`
      <shadcn-input-group-addon align="inline-end">after</shadcn-input-group-addon>
      <input data-testid="control">
      <shadcn-input-group-addon>before</shadcn-input-group-addon>
    `);
    const addon = (align: string) => box(get(page, `shadcn-input-group-addon[align="${align}"]`));
    const control = box(field(page));

    expect(addon('inline-start').right).toBeLessThanOrEqual(control.left + 0.5);
    expect(addon('inline-end').left).toBeGreaterThanOrEqual(control.right - 0.5);
  });

  test('places block add-ons above and below, across the whole width', async () => {
    const page = await grouped(`
      <shadcn-input-group-addon align="block-end">below</shadcn-input-group-addon>
      <shadcn-input-group-input data-testid="control"></shadcn-input-group-input>
      <shadcn-input-group-addon align="block-start">above</shadcn-input-group-addon>
    `);
    const addon = (align: string) => box(get(page, `shadcn-input-group-addon[align="${align}"]`));
    const control = box(field(page));

    expect(addon('block-start').bottom).toBeLessThanOrEqual(control.top + 0.5);
    expect(addon('block-end').top).toBeGreaterThanOrEqual(control.bottom - 0.5);
    for (const align of ['block-start', 'block-end']) {
      expect(addon(align).width).toBeCloseTo(group(page).clientWidth, 0);
    }
    expect(control.width).toBeCloseTo(group(page).clientWidth, 0);
  });

  test.each(controls)('pressing an add-on focuses %s', async (_case, control) => {
    const page = await grouped(`${control}<shadcn-input-group-addon>Label</shadcn-input-group-addon>`);

    await click(get(page, 'shadcn-input-group-addon'));

    expect(deepActiveElement()).toBe(native(field(page)));
  });

  test('pressing a slot add-on focuses the control', async () => {
    const page = await grouped('<span slot="prefix">$</span><shadcn-input data-testid="control"></shadcn-input>');

    await click(get(page, 'span'));

    expect(hasFocusWithin(field(page))).toBe(true);
  });

  test('a button in an add-on keeps focus, clicks and can submit', async () => {
    const page = await mount(`
      <form>
        <shadcn-input-group>
          <shadcn-input-group-input name="q" value="x" aria-label="Query"></shadcn-input-group-input>
          <shadcn-input-group-addon align="inline-end">
            <shadcn-input-group-button type="submit">Search</shadcn-input-group-button>
          </shadcn-input-group-addon>
        </shadcn-input-group>
      </form>
    `);
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);

    await click(get(page, 'shadcn-input-group-button'));

    expect(submit).toHaveBeenCalledOnce();
    expect(hasFocusWithin(get(page, 'shadcn-input-group-button'))).toBe(true);
  });

  test('has no accessibility violations', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-field-label>Website</shadcn-field-label>
        <shadcn-input-group>
          <shadcn-input-group-input placeholder="example.com"></shadcn-input-group-input>
          <shadcn-input-group-addon><shadcn-input-group-text>https://</shadcn-input-group-text></shadcn-input-group-addon>
          <shadcn-input-group-addon align="inline-end">
            <shadcn-input-group-button size="icon-xs" aria-label="Copy">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5z" /></svg>
            </shadcn-input-group-button>
          </shadcn-input-group-addon>
        </shadcn-input-group>
      </shadcn-field>
      <shadcn-input-group aria-label="Message">
        <shadcn-input-group-textarea aria-label="Message" placeholder="Ask"></shadcn-input-group-textarea>
        <shadcn-input-group-addon align="block-end">
          <shadcn-input-group-text>12 left</shadcn-input-group-text>
          <shadcn-input-group-button variant="default" size="sm">Send</shadcn-input-group-button>
        </shadcn-input-group-addon>
      </shadcn-input-group>
    `);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Website', 'Message']);
    expect((await accessibleNames(page, 'group')).filter(Boolean)).toEqual(['Message']);
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-input-group state', () => {
  test.each(controls)('shows the focus of %s as one ring around the group', async (_case, control) => {
    const page = await grouped(`${control}<shadcn-input-group-addon>@</shadcn-input-group-addon>`);
    expect(style(group(page)).boxShadow).toBe('none');

    await click(native(field(page)));

    await expect.poll(() => style(group(page)).boxShadow).not.toBe('none');
    const inner = style(native(field(page)));
    expect(inner.borderTopWidth === '0px' || /, 0\)|\/ 0\)|transparent/.test(inner.borderTopColor)).toBe(true);
    expect(inner.boxShadow === 'none' || /, 0\) 0px|\/ 0\) 0px/.test(inner.boxShadow)).toBe(true);
    expect(style(native(field(page))).backgroundColor).toBe('rgba(0, 0, 0, 0)');

    await press('{Tab}');
    await expect.poll(() => style(group(page)).boxShadow).toBe('none');
  });

  test('a focused button in it does not ring the group', async () => {
    const page = await grouped(`
      <shadcn-input-group-input></shadcn-input-group-input>
      <shadcn-input-group-addon align="inline-end">
        <shadcn-input-group-button>Go</shadcn-input-group-button>
      </shadcn-input-group-addon>
    `);

    await press('{Tab}{Tab}');

    expect(hasFocusWithin(get(page, 'shadcn-input-group-button'))).toBe(true);
    expect(style(group(page)).boxShadow).toBe('none');
  });

  test.each(controls)('shows %s as invalid', async (_case, control) => {
    const page = await grouped(control);
    const border = style(group(page)).borderTopColor;

    field(page).setAttribute('aria-invalid', 'true');
    await expect.poll(() => style(group(page)).borderTopColor).not.toBe(border);

    field(page).removeAttribute('aria-invalid');
    await expect.poll(() => style(group(page)).borderTopColor).toBe(border);
  });

  test('shows a control the form has found invalid', async () => {
    const page = await mount(`
      <form>
        <shadcn-input-group>
          <shadcn-input-group-input required aria-label="Name"></shadcn-input-group-input>
        </shadcn-input-group>
        <button>Save</button>
      </form>
    `);
    const border = style(group(page)).borderTopColor;

    await click(get(page, 'button'));

    await expect.poll(() => style(group(page)).borderTopColor).not.toBe(border);
  });

  test.each(controls)('shows %s as disabled', async (_case, control) => {
    const page = await mount(`<fieldset><shadcn-input-group>${control}</shadcn-input-group></fieldset>`);
    expect(style(group(page)).opacity).toBe('1');

    field(page).setAttribute('disabled', '');
    await expect.poll(() => style(group(page)).opacity).toBe('0.5');

    field(page).removeAttribute('disabled');
    await expect.poll(() => style(group(page)).opacity).toBe('1');

    get<HTMLFieldSetElement>(page, 'fieldset').disabled = true;
    await expect.poll(() => style(group(page)).opacity).toBe('0.5');
  });
});

describe('shadcn-input-group controls', () => {
  test('its input and textarea are form controls', async () => {
    const page = await mount(`
      <form>
        <shadcn-input-group><shadcn-input-group-input name="a"></shadcn-input-group-input></shadcn-input-group>
        <shadcn-input-group><shadcn-input-group-textarea name="b"></shadcn-input-group-textarea></shadcn-input-group>
      </form>
    `);

    await click(get(page, 'shadcn-input-group-input'));
    await userEvent.keyboard('one');
    await click(get(page, 'shadcn-input-group-textarea'));
    await userEvent.keyboard('two');

    expect([...new FormData(get<HTMLFormElement>(page, 'form'))]).toEqual([
      ['a', 'one'],
      ['b', 'two'],
    ]);
  });

  test('is one line high until it has a textarea or a block add-on', async () => {
    const page = await mount(`
      <shadcn-input-group><shadcn-input-group-input></shadcn-input-group-input></shadcn-input-group>
      <shadcn-input-group><shadcn-input></shadcn-input></shadcn-input-group>
      <shadcn-input-group><shadcn-input-group-textarea></shadcn-input-group-textarea></shadcn-input-group>
    `);
    const [input, plain, textarea] = [...page.querySelectorAll('shadcn-input-group')].map(
      (host) => box(part(host, 'input-group')).height,
    );

    expect([input, plain]).toEqual([32, 32]);
    expect(textarea).toBeGreaterThanOrEqual(64);
  });

  test('its button has the small sizes', async () => {
    const page = await mount(
      ['', 'size="sm"', 'size="icon-xs"', 'size="icon-sm"']
        .map((size) => `<shadcn-input-group-button ${size} aria-label="x">x</shadcn-input-group-button>`)
        .join(''),
    );
    const sizes = [...page.querySelectorAll('shadcn-input-group-button')].map((button) => {
      const { width, height } = box(part(button, 'button'));
      return button.getAttribute('size')?.startsWith('icon') ? [width, height] : height;
    });

    expect(sizes).toEqual([24, 32, [24, 24], [32, 32]]);
  });
});
