import { describe, expect, test } from 'vitest';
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
import '../toggle/index.js';
import './index.js';
import type { ToggleGroup, ToggleGroupItem } from './toggle-group.js';

const group = (page: Element) => get<ToggleGroup>(page, 'shadcn-toggle-group');
const items = (page: Element) => [...page.querySelectorAll<ToggleGroupItem>('shadcn-toggle-group-item, shadcn-toggle')];
const item = (page: Element, value: string) => items(page).find((each) => each.value === value)!;
const button = (page: Element, value: string) => part(item(page, value), 'toggle');
const pressed = (page: Element) => items(page).filter((each) => each.pressed).map((each) => each.value);
const focused = () => (deepActiveElement()?.getRootNode() as ShadowRoot | undefined)?.host.getAttribute('value');

const align = (attributes = '', tag = 'shadcn-toggle-group-item') => `
  <shadcn-toggle-group aria-label="Alignment" ${attributes}>
    <${tag} value="left">Left</${tag}>
    <${tag} value="center">Center</${tag}>
    <${tag} value="right">Right</${tag}>
  </shadcn-toggle-group>`;

function heard(page: Element) {
  const events: [string, unknown][] = [];
  for (const name of ['toggle-group-value-change', 'toggle-group-change']) {
    page.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe.each(['shadcn-toggle-group-item', 'shadcn-toggle'])('shadcn-toggle-group of %s', (tag) => {
  test('a single group holds at most one', async () => {
    const page = await mount(align('value="left"', tag));
    expect(pressed(page)).toEqual(['left']);

    await click(button(page, 'right'));
    expect(pressed(page)).toEqual(['right']);
    expect(group(page).value).toBe('right');

    await click(button(page, 'right'));
    expect(pressed(page)).toEqual([]);
    expect(group(page).value).toBe('');
  });

  test('a multiple group holds any number', async () => {
    const page = await mount(align('type="multiple" value="left,right"', tag));
    expect(pressed(page)).toEqual(['left', 'right']);

    await click(button(page, 'center'));
    await click(button(page, 'left'));

    expect(group(page).values).toEqual(['right', 'center']);
    expect(group(page).value).toBe('right,center');
    expect(pressed(page)).toEqual(['center', 'right']);
  });
});

describe('shadcn-toggle-group state', () => {
  test('a user press fires toggle-group-value-change first and toggle-group-change after', async () => {
    const page = await mount(align('type="multiple" value="left"'));
    const events = heard(page);
    const during: string[] = [];
    page.addEventListener('toggle-group-value-change', () => during.push(group(page).value));

    await click(button(page, 'center'));

    const detail = { value: 'left,center', values: ['left', 'center'] };
    expect(during).toEqual(['left']);
    expect(events).toEqual([
      ['toggle-group-value-change', detail],
      ['toggle-group-change', detail],
    ]);
  });

  test('preventDefault on toggle-group-value-change keeps the selection', async () => {
    const page = await mount(align('value="left"'));
    const events = heard(page);
    page.addEventListener('toggle-group-value-change', (event) => event.preventDefault());

    await click(button(page, 'center'));

    expect(pressed(page)).toEqual(['left']);
    expect(events.map(([name]) => name)).toEqual(['toggle-group-value-change']);
  });

  test('a script setting value, values or pressed fires nothing', async () => {
    const page = await mount(align('type="multiple"'));
    const events = heard(page);

    group(page).value = 'left';
    await settle();
    expect(pressed(page)).toEqual(['left']);

    group(page).values = ['center', 'right'];
    await settle();
    expect(pressed(page)).toEqual(['center', 'right']);

    item(page, 'left').pressed = true;
    await settle();
    expect(group(page).values).toEqual(['center', 'right', 'left']);
    expect(events).toEqual([]);
  });

  test('items marked pressed are the value where the group has none', async () => {
    const page = await mount(
      `<shadcn-toggle-group type="multiple">
        <shadcn-toggle-group-item value="a" pressed>A</shadcn-toggle-group-item>
        <shadcn-toggle-group-item value="b">B</shadcn-toggle-group-item>
      </shadcn-toggle-group>`,
    );

    expect(group(page).values).toEqual(['a']);
    expect(pressed(page)).toEqual(['a']);
  });

  test('items added later follow the group', async () => {
    const page = await mount(align('value="justify" size="sm" variant="outline"'));

    group(page).insertAdjacentHTML('beforeend', '<shadcn-toggle-group-item value="justify">J</shadcn-toggle-group-item>');
    await settle();

    expect(pressed(page)).toEqual(['justify']);
    expect(button(page, 'justify').getBoundingClientRect().height).toBe(28);
  });

  test('a disabled group disables every item, and enabling it brings them back', async () => {
    const page = await mount(align('disabled value="left"'));
    const disabled = async () =>
      (await accessibleNodes(page)).filter((node) => node.role === 'button').map((node) => Boolean(node.disabled));

    expect(await disabled()).toEqual([true, true, true]);
    item(page, 'center').click();
    await settle();
    expect(pressed(page)).toEqual(['left']);

    group(page).disabled = false;
    await settle();
    expect(await disabled()).toEqual([false, false, false]);
  });

  test('has a name, and its items say whether they are pressed', async () => {
    const page = await mount(align('value="left"'));

    expect(await accessibleNames(page, 'group')).toEqual(['Alignment']);
    const buttons = (await accessibleNodes(page)).filter((node) => node.role === 'button');
    expect(buttons.map((node) => [node.name, String(node.pressed ?? false)])).toEqual([
      ['Left', 'true'],
      ['Center', 'false'],
      ['Right', 'false'],
    ]);
  });
});

describe('shadcn-toggle-group keys', () => {
  const around = (attributes = '') =>
    mount(`<button id="before">Before</button>${align(attributes)}<button id="after">After</button>`);

  test('is one Tab stop, on the pressed item or the first', async () => {
    const page = await around('value="center"');
    get(page, '#before').focus();

    await press('{Tab}');
    expect(focused()).toBe('center');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#after'));
    await press('{Shift>}{Tab}{/Shift}');
    expect(focused()).toBe('center');
  });

  test('arrows, Home and End move the focus without pressing, and wrap', async () => {
    const page = await around();
    button(page, 'left').focus();

    for (const [key, value] of [
      ['{ArrowRight}', 'center'],
      ['{End}', 'right'],
      ['{ArrowRight}', 'left'],
      ['{ArrowLeft}', 'right'],
      ['{Home}', 'left'],
      ['{ArrowDown}', 'left'],
    ]) {
      await press(key);
      expect(focused()).toBe(value);
    }
    expect(pressed(page)).toEqual([]);

    // The item focus was left on is where Tab comes back to.
    await press('{ArrowRight}{Tab}{Shift>}{Tab}{/Shift}');
    expect(focused()).toBe('center');
  });

  test('right to left, the Left arrow goes on', async () => {
    const page = await mount(`<div dir="rtl">${align()}</div>`);
    button(page, 'left').focus();

    await press('{ArrowLeft}');
    expect(focused()).toBe('center');
  });

  test('vertical uses Up and Down', async () => {
    const page = await around('orientation="vertical"');
    button(page, 'left').focus();

    await press('{ArrowDown}');
    expect(focused()).toBe('center');
    await press('{ArrowRight}');
    expect(focused()).toBe('center');
    await press('{ArrowUp}');
    expect(focused()).toBe('left');
  });

  test('disabled items are skipped', async () => {
    const page = await around();
    item(page, 'center').disabled = true;
    await settle();
    button(page, 'left').focus();

    await press('{ArrowRight}');

    expect(focused()).toBe('right');
  });

  test('Space presses the focused item', async () => {
    const page = await around();
    button(page, 'left').focus();

    await press(' ');

    expect(pressed(page)).toEqual(['left']);
  });
});

describe('shadcn-toggle-group looks', () => {
  const corners = (page: Element) =>
    items(page).map((each) => {
      const style = getComputedStyle(part(each, 'toggle'));
      return [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ].map(parseFloat);
    });
  const boxes = (page: Element) => items(page).map((each) => each.getBoundingClientRect());

  test('items are 8px apart by default, with all their corners', async () => {
    const page = await mount(align('variant="outline"'));
    const [first, second] = boxes(page);

    expect(second.x - first.right).toBeCloseTo(8, 0);
    expect(corners(page)).toEqual(Array(3).fill([10, 10, 10, 10]));
  });

  test('spacing sets the gap in steps of 0.25rem', async () => {
    const page = await mount(align('spacing="1"'));
    const [first, second] = boxes(page);

    expect(second.x - first.right).toBeCloseTo(4, 0);
  });

  test('with no spacing they are joined, with one border between two', async () => {
    const page = await mount(align('spacing="0" variant="outline"'));
    const [first, second] = boxes(page);

    expect(second.x).toBeCloseTo(first.right, 0);
    expect(corners(page)).toEqual([
      [10, 0, 0, 10],
      [0, 0, 0, 0],
      [0, 10, 10, 0],
    ]);
    const borders = items(page).map((each) => getComputedStyle(part(each, 'toggle')).borderLeftWidth);
    expect(borders).toEqual(['1px', '0px', '0px']);
  });

  test('joined right to left and vertical', async () => {
    const rtl = await mount(`<div dir="rtl">${align('spacing="0"')}</div>`);
    expect(corners(rtl)[0]).toEqual([0, 10, 10, 0]);
    rtl.remove();

    const vertical = await mount(align('spacing="0" orientation="vertical"'));
    expect(corners(vertical)).toEqual([
      [10, 10, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 10, 10],
    ]);
    const widths = boxes(vertical).map((box) => box.width);
    expect(new Set(widths).size).toBe(1);
  });

  test('changing the spacing joins and parts them', async () => {
    const page = await mount(align());

    group(page).spacing = 0;
    await settle();
    expect(corners(page)[1]).toEqual([0, 0, 0, 0]);

    group(page).spacing = 2;
    await settle();
    expect(corners(page)[1]).toEqual([10, 10, 10, 10]);
  });

  test('passes its variant and size to the items', async () => {
    const page = await mount(align('variant="outline" size="lg"'));

    expect(boxes(page).map((box) => box.height)).toEqual([36, 36, 36]);
    expect(getComputedStyle(button(page, 'left')).borderTopColor).not.toMatch(/transparent|, 0\)|\/ 0\)/);
  });

  test('axe finds nothing in light or dark', async () => {
    const page = await mount(`${align('value="left"')}${align('spacing="0" variant="outline" disabled')}`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
