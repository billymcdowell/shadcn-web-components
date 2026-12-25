import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../checkbox/index.js';
import '../dropdown-menu/index.js';
import '../input-group/index.js';
import '../input/index.js';
import '../native-select/index.js';
import '../popover/index.js';
import '../select/index.js';
import './index.js';
import type { ButtonGroupSeparator } from './button-group.js';

const buttons = (page: Element) => [...page.querySelectorAll('shadcn-button')];
const boxes = (page: Element) => buttons(page).map((each) => part(each, 'button'));

/** Radii clockwise from the top left corner. */
function corners(element: Element): string[] {
  const style = getComputedStyle(element);
  return [
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ];
}

const all = ['10px', '10px', '10px', '10px'];
const leftEnd = ['10px', '0px', '0px', '10px'];
const rightEnd = ['0px', '10px', '10px', '0px'];
const topEnd = ['10px', '10px', '0px', '0px'];
const bottomEnd = ['0px', '0px', '10px', '10px'];
const none = ['0px', '0px', '0px', '0px'];

const rect = (element: Element) => element.getBoundingClientRect();

const three = (attributes = '', button = '') => `
  <shadcn-button-group aria-label="Text alignment" ${attributes}>
    <shadcn-button variant="outline" ${button}>Left</shadcn-button>
    <shadcn-button variant="outline" ${button}>Center</shadcn-button>
    <shadcn-button variant="outline" ${button}>Right</shadcn-button>
  </shadcn-button-group>`;

describe('shadcn-button-group', () => {
  test('it is a group named by the page', async () => {
    const page = await mount(`
      <span id="heading">Zoom</span>
      ${three()}
      <shadcn-button-group aria-labelledby="heading"><shadcn-button>In</shadcn-button></shadcn-button-group>`);
    expect(await accessibleNames(page, 'group')).toEqual(['Text alignment', 'Zoom']);
  });

  test('a row has 10px outer corners and no doubled border', async () => {
    const page = await mount(three());
    const [first, middle, last] = boxes(page);
    expect(corners(first!)).toEqual(leftEnd);
    expect(corners(middle!)).toEqual(none);
    expect(corners(last!)).toEqual(rightEnd);
    expect(getComputedStyle(first!).borderLeftWidth).toBe('1px');
    expect(getComputedStyle(middle!).borderLeftWidth).toBe('0px');
    expect(getComputedStyle(last!).borderLeftWidth).toBe('0px');
    expect(rect(middle!).left).toBeCloseTo(rect(first!).right, 1);
    expect(rect(last!).left).toBeCloseTo(rect(middle!).right, 1);
  });

  test('right to left, the first button is rounded on the right', async () => {
    const page = await mount(`<div dir="rtl">${three()}</div>`);
    const [first, middle, last] = boxes(page);
    expect(corners(first!)).toEqual(rightEnd);
    expect(corners(last!)).toEqual(leftEnd);
    expect(getComputedStyle(middle!).borderRightWidth).toBe('0px');
    expect(rect(middle!).right).toBeCloseTo(rect(first!).left, 1);
  });

  test('a column has 10px outer corners, one width and no doubled border', async () => {
    const page = await mount(three('orientation="vertical"'));
    const [first, middle, last] = boxes(page);
    expect(corners(first!)).toEqual(topEnd);
    expect(corners(middle!)).toEqual(none);
    expect(corners(last!)).toEqual(bottomEnd);
    expect(getComputedStyle(middle!).borderTopWidth).toBe('0px');
    expect(rect(middle!).top).toBeCloseTo(rect(first!).bottom, 1);
    expect(rect(first!).width).toBeCloseTo(rect(middle!).width, 1);
    expect(rect(last!).width).toBeCloseTo(rect(middle!).width, 1);
  });

  test.each(['xs', 'sm', 'icon-sm'])('buttons of size %s have the same 10px outer corners', async (size) => {
    const page = await mount(three('', `size="${size}"`));
    expect(corners(boxes(page)[0]!)).toEqual(leftEnd);
    expect(corners(boxes(page)[2]!)).toEqual(rightEnd);
  });

  test('a button on its own keeps all its corners', async () => {
    const page = await mount(`
      <shadcn-button-group><shadcn-button variant="outline" size="sm">Only</shadcn-button></shadcn-button-group>`);
    expect(corners(boxes(page)[0]!)).toEqual(all);
  });

  test('buttons that are added, hidden and removed are joined again', async () => {
    const page = await mount(three());
    const group = get(page, 'shadcn-button-group');
    const [left, , right] = buttons(page);

    right!.setAttribute('hidden', '');
    await settle();
    expect(corners(boxes(page)[1]!)).toEqual(rightEnd);

    right!.removeAttribute('hidden');
    group.insertAdjacentHTML('beforeend', '<shadcn-button variant="outline">Justify</shadcn-button>');
    await settle();
    expect(corners(boxes(page)[2]!)).toEqual(none);
    expect(corners(boxes(page)[3]!)).toEqual(rightEnd);

    page.append(left!);
    await settle();
    expect(corners(part(left!, 'button'))).toEqual(all);
    expect(corners(part(buttons(page)[0]!, 'button'))).toEqual(leftEnd);
  });

  test('native controls put straight in are joined too', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Search">
        <input aria-label="Query" style="border: 1px solid; border-radius: 10px" />
        <button style="border: 1px solid; border-radius: 10px">Go</button>
      </shadcn-button-group>`);
    expect(corners(get(page, 'input'))).toEqual(leftEnd);
    expect(corners(get(page, 'button'))).toEqual(rightEnd);
    expect(getComputedStyle(get(page, 'button')).borderLeftWidth).toBe('0px');
  });

  test('an input is joined and takes the width that is left', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Search" style="width: 400px">
        <shadcn-input aria-label="Query"></shadcn-input>
        <shadcn-button variant="outline">Go</shadcn-button>
      </shadcn-button-group>`);
    const input = part(get(page, 'shadcn-input'), 'input');
    const button = boxes(page)[0]!;
    expect(corners(input)).toEqual(leftEnd);
    expect(corners(button)).toEqual(rightEnd);
    expect(rect(input).width + rect(button).width).toBeCloseTo(400, 0);
  });

  test('a native select is joined', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Price">
        <shadcn-native-select aria-label="Currency"><option>EUR</option></shadcn-native-select>
        <shadcn-input aria-label="Amount"></shadcn-input>
      </shadcn-button-group>`);
    const select = part(get(page, 'shadcn-native-select'), 'select');
    const input = part(get(page, 'shadcn-input'), 'input');
    expect(corners(select)).toEqual(leftEnd);
    expect(corners(input)).toEqual(rightEnd);
    expect(rect(input).left).toBeCloseTo(rect(select).right, 1);
  });

  test('a select is joined', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Price">
        <shadcn-select aria-label="Currency" value="eur">
          <shadcn-select-trigger></shadcn-select-trigger>
          <shadcn-select-content><shadcn-select-item value="eur">EUR</shadcn-select-item></shadcn-select-content>
        </shadcn-select>
        <shadcn-input aria-label="Amount"></shadcn-input>
      </shadcn-button-group>`);
    const select = part(get(page, 'shadcn-select-trigger'), 'trigger');
    const input = part(get(page, 'shadcn-input'), 'input');
    await expect.poll(() => corners(select)).toEqual(leftEnd);
    expect(corners(input)).toEqual(rightEnd);
    expect(getComputedStyle(input).borderLeftWidth).toBe('0px');
    expect(rect(input).left).toBeCloseTo(rect(select).right, 1);
  });

  test('an input group is joined as one box and takes the width that is left', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Message" style="width: 400px">
        <shadcn-button variant="outline">Add</shadcn-button>
        <shadcn-input-group>
          <shadcn-input-group-input aria-label="Text"></shadcn-input-group-input>
          <shadcn-input-group-addon align="inline-end">
            <shadcn-input-group-button>Send</shadcn-input-group-button>
          </shadcn-input-group-addon>
        </shadcn-input-group>
      </shadcn-button-group>`);
    const box = part(get(page, 'shadcn-input-group'), 'input-group');
    expect(corners(box)).toEqual(rightEnd);
    expect(getComputedStyle(box).borderLeftWidth).toBe('0px');
    const add = part(get(page, 'shadcn-button'), 'button');
    expect(rect(add).width + rect(box).width).toBeCloseTo(400, 0);
    // What is inside the input group is not part of the outer join.
    expect(get(page, 'shadcn-input-group-button').hasAttribute('data-join')).toBe(false);
    expect(get(page, 'shadcn-input-group-input').hasAttribute('data-join')).toBe(false);
  });

  test.each([
    ['dropdown menu', 'shadcn-dropdown-menu'],
    ['popover', 'shadcn-popover'],
  ])('the button around which a %s trigger is wrapped is joined, and the content is not', async (_, tag) => {
    const page = await mount(`
      <shadcn-button-group aria-label="Actions">
        <shadcn-button variant="outline">Follow</shadcn-button>
        <${tag}>
          <${tag}-trigger><shadcn-button variant="outline" aria-label="More">+</shadcn-button></${tag}-trigger>
          <${tag}-content><shadcn-button variant="outline">Inside</shadcn-button></${tag}-content>
        </${tag}>
      </shadcn-button-group>`);
    const [follow, more, inside] = boxes(page);
    expect(corners(follow!)).toEqual(leftEnd);
    expect(corners(more!)).toEqual(rightEnd);
    expect(rect(more!).left).toBeCloseTo(rect(follow!).right, 1);
    expect(rect(more!).height).toBeCloseTo(rect(follow!).height, 1);

    await click(more!);
    expect(buttons(page)[2]!.hasAttribute('data-join')).toBe(false);
    expect(corners(inside!)).toEqual(all);
    expect(corners(more!)).toEqual(rightEnd);
  });

  test('a checkbox keeps its shape', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Rows">
        <shadcn-checkbox aria-label="All"></shadcn-checkbox>
        <shadcn-button variant="outline">Delete</shadcn-button>
      </shadcn-button-group>`);
    expect(corners(part(get(page, 'shadcn-checkbox'), 'checkbox'))).not.toContain('0px');
  });

  test('groups inside a group stand apart and each is joined', async () => {
    const page = await mount(`
      <shadcn-button-group aria-label="Pages">
        <shadcn-button-group aria-label="Numbers">
          <shadcn-button variant="outline">1</shadcn-button>
          <shadcn-button variant="outline">2</shadcn-button>
        </shadcn-button-group>
        <shadcn-button-group aria-label="Arrows">
          <shadcn-button variant="outline">Back</shadcn-button>
          <shadcn-button variant="outline">Next</shadcn-button>
        </shadcn-button-group>
      </shadcn-button-group>`);
    const [one, two, back, next] = boxes(page);
    expect(corners(one!)).toEqual(leftEnd);
    expect(corners(two!)).toEqual(rightEnd);
    expect(corners(back!)).toEqual(leftEnd);
    expect(corners(next!)).toEqual(rightEnd);
    expect(rect(back!).left - rect(two!).right).toBeCloseTo(8, 0);
  });

  test('the focus ring is drawn over the neighbour', async () => {
    const page = await mount(three());
    const [first] = boxes(page);
    await press('{Tab}');
    expect(getComputedStyle(first!).zIndex).toBe('1');
    expect(getComputedStyle(first!).position).toBe('relative');
  });

  test('--button-group-gap separates the buttons', async () => {
    const page = await mount(three('style="--button-group-gap: 4px"'));
    const [first, middle] = boxes(page);
    expect(rect(middle!).left - rect(first!).right).toBeCloseTo(4, 0);
  });

  test('it has no axe violations', async () => {
    const page = await mount(`
      ${three()}
      <shadcn-button-group aria-label="Search" orientation="vertical">
        <shadcn-button-group-text>Prefix</shadcn-button-group-text>
        <shadcn-button-group-separator></shadcn-button-group-separator>
        <shadcn-input aria-label="Query"></shadcn-input>
      </shadcn-button-group>`);
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-button-group-text', () => {
  const addressed = `
    <shadcn-button-group aria-label="Address">
      <shadcn-button-group-text><label for="domain">https://</label></shadcn-button-group-text>
      <shadcn-input id="domain"></shadcn-input>
    </shadcn-button-group>`;

  test('it is a joined box as high as its neighbours', async () => {
    const page = await mount(addressed);
    const text = part(get(page, 'shadcn-button-group-text'), 'text');
    const input = part(get(page, 'shadcn-input'), 'input');
    expect(corners(text)).toEqual(leftEnd);
    expect(corners(input)).toEqual(rightEnd);
    expect(rect(text).height).toBeCloseTo(rect(input).height, 1);
    expect(rect(input).left).toBeCloseTo(rect(text).right, 1);
  });

  test('a label in it names the field', async () => {
    const page = await mount(addressed);
    expect(await accessibleNames(page, 'textbox')).toEqual(['https://']);
  });

  test('its icon is 16px', async () => {
    const page = await mount(`
      <shadcn-button-group-text><svg viewBox="0 0 24 24" aria-hidden="true"></svg>Link</shadcn-button-group-text>`);
    expect(rect(get(page, 'svg')).width).toBe(16);
    expect(rect(get(page, 'svg')).height).toBe(16);
  });
});

describe('shadcn-button-group-separator', () => {
  const split = (group = '', separator = '') => `
    <shadcn-button-group aria-label="Clipboard" ${group}>
      <shadcn-button variant="secondary">Copy</shadcn-button>
      <shadcn-button-group-separator ${separator}></shadcn-button-group-separator>
      <shadcn-button variant="secondary">Paste</shadcn-button>
    </shadcn-button-group>`;
  const separator = (page: Element) => get<ButtonGroupSeparator>(page, 'shadcn-button-group-separator');
  const line = (page: Element) => part(separator(page), 'separator');

  test('it is a line across a row', async () => {
    const page = await mount(split());
    expect(line(page).getAttribute('role')).toBe('separator');
    expect(line(page).getAttribute('aria-orientation')).toBe('vertical');
    expect(rect(line(page)).width).toBe(1);
    expect(rect(line(page)).height).toBeCloseTo(rect(boxes(page)[0]!).height - 2, 1);
    const [copy, paste] = boxes(page);
    expect(rect(line(page)).left).toBeCloseTo(rect(copy!).right, 1);
    expect(rect(paste!).left).toBeCloseTo(rect(line(page)).right, 1);
    expect(corners(copy!)).toEqual(leftEnd);
    expect(corners(paste!)).toEqual(rightEnd);
  });

  test('it turns with the group', async () => {
    const page = await mount(split('orientation="vertical"'));
    expect(line(page).getAttribute('aria-orientation')).toBe('horizontal');
    expect(rect(line(page)).height).toBe(1);
    expect(rect(line(page)).width).toBeCloseTo(rect(boxes(page)[0]!).width - 2, 1);

    get(page, 'shadcn-button-group').setAttribute('orientation', 'horizontal');
    await settle();
    expect(line(page).getAttribute('aria-orientation')).toBe('vertical');
  });

  test('its own orientation is kept', async () => {
    const page = await mount(split('', 'orientation="horizontal"'));
    expect(separator(page).orientation).toBe('horizontal');
    expect(line(page).getAttribute('aria-orientation')).toBe('horizontal');
  });
});
