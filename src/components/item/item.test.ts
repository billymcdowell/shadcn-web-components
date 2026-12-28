import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { Item } from './item.js';

const image =
  '<img alt="" src="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'80\' height=\'80\'/%3E">';
const icon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/></svg>';
const composed = (attributes = '', media = `<shadcn-item-media variant="icon">${icon}</shadcn-item-media>`) => `
  <shadcn-item ${attributes}>
    ${media}
    <shadcn-item-content>
      <shadcn-item-title>Security alert</shadcn-item-title>
      <shadcn-item-description>New sign-in from another device.</shadcn-item-description>
    </shadcn-item-content>
    <shadcn-item-actions><span>Review</span></shadcn-item-actions>
  </shadcn-item>`;
const item = (page: Element) => get<Item>(page, 'shadcn-item');
const box = (page: Element, selector = 'shadcn-item') => part(get(page, selector), 'item');
const rect = (page: Element, selector: string) => get(page, selector).getBoundingClientRect();
const roles = async (page: Element) => (await accessibleNodes(page)).map((node) => node.role);

describe('shadcn-item', () => {
  test('is plain content: not focusable, with no role of its own', async () => {
    const page = await mount(composed());

    await press('{Tab}');

    expect(deepActiveElement()).toBe(document.body);
    for (const role of ['option', 'listitem', 'button', 'link']) expect(await roles(page)).not.toContain(role);
    expect(item(page).dataset).toMatchObject({ slot: 'item', variant: 'default', size: 'default' });
  });

  test.each(['ltr', 'rtl'])('%s: media, content and actions are in a row', async (dir) => {
    const page = await mount(`<div dir="${dir}" style="width: 400px">${composed()}</div>`);
    const order = ['shadcn-item-media', 'shadcn-item-content', 'shadcn-item-actions'].map((each) => rect(page, each).left);

    expect(order).toEqual([...order].sort((a, b) => (dir === 'ltr' ? a - b : b - a)));
    expect(rect(page, 'shadcn-item-content').width).toBeGreaterThan(200);
  });

  test('media lines up with the title when there is a description, and is centred without one', async () => {
    const page = await mount(composed());
    const top = () => rect(page, 'shadcn-item-media').top - rect(page, 'shadcn-item-content').top;
    expect(top()).toBeCloseTo(2, 0);

    get(page, 'shadcn-item-description').remove();
    await settle();

    const media = rect(page, 'shadcn-item-media');
    const content = rect(page, 'shadcn-item-content');
    expect(media.top + media.height / 2).toBeCloseTo(content.top + content.height / 2, 0);
  });

  test.each([
    ['default', 40, '12px'],
    ['sm', 32, '12px'],
    ['xs', 24, '10px'],
  ])('size %s has its own image size and padding', async (size, pixels, padding) => {
    const page = await mount(composed(`size="${size}"`, `<shadcn-item-media variant="image">${image}</shadcn-item-media>`));

    expect(rect(page, 'img').width).toBe(pixels);
    expect(getComputedStyle(box(page)).paddingInlineStart).toBe(padding);
  });

  test('outline has a border and muted a background', async () => {
    const page = await mount(composed() + composed('variant="outline"') + composed('variant="muted"'));
    const looks = [...page.querySelectorAll('shadcn-item')].map((each) => {
      const style = getComputedStyle(part(each, 'item'));
      return [style.borderTopColor === 'rgba(0, 0, 0, 0)', style.backgroundColor === 'rgba(0, 0, 0, 0)'];
    });

    expect(looks).toEqual([
      [true, true],
      [false, true],
      [true, false],
    ]);
  });

  test('clamps the title to one line and the description to two', async () => {
    const long = 'A rather long line of words. '.repeat(20);
    const page = await mount(`<div style="width: 240px"><shadcn-item><shadcn-item-content>
      <shadcn-item-title>${long}</shadcn-item-title><shadcn-item-description>${long}</shadcn-item-description>
    </shadcn-item-content></shadcn-item></div>`);

    expect(rect(page, 'shadcn-item-title').height).toBeLessThanOrEqual(21);
    expect(rect(page, 'shadcn-item-description').height).toBeCloseTo(42, 0);
    expect(box(page).scrollWidth).toBeLessThanOrEqual(240);
  });

  test('header and footer take a line of their own', async () => {
    const page = await mount(`<div style="width: 300px"><shadcn-item variant="outline">
      <shadcn-item-header>Header</shadcn-item-header>
      <shadcn-item-content>Content</shadcn-item-content>
      <shadcn-item-footer>Footer</shadcn-item-footer></shadcn-item></div>`);

    expect(rect(page, 'shadcn-item-header').bottom).toBeLessThanOrEqual(rect(page, 'shadcn-item-content').top);
    expect(rect(page, 'shadcn-item-footer').top).toBeGreaterThanOrEqual(rect(page, 'shadcn-item-content').bottom);
    expect(rect(page, 'shadcn-item-header').width).toBeCloseTo(300 - 26, 0);
  });

  test('a second content is only as wide as it needs', async () => {
    const page = await mount(`<div style="width: 300px"><shadcn-item>
      <shadcn-item-content>Payment</shadcn-item-content><shadcn-item-content>$100</shadcn-item-content></shadcn-item></div>`);
    const [first, second] = [...page.querySelectorAll('shadcn-item-content')].map((each) => each.getBoundingClientRect());

    expect(second.width).toBeLessThan(60);
    expect(first.width).toBeGreaterThan(180);
  });

  test('underlines a link in the description', async () => {
    const page = await mount('<shadcn-item><shadcn-item-content><shadcn-item-description>Read <a href="#plan">the plan</a>.</shadcn-item-description></shadcn-item-content></shadcn-item>');

    expect(getComputedStyle(get(page, 'a')).textDecorationLine).toBe('underline');
  });
});

describe('shadcn-item as a link or a button', () => {
  test('with href is one link around the content, named by it or by aria-label', async () => {
    const page = await mount(composed('href="#alerts"'));
    expect((await accessibleNames(page, 'link'))[0]).toContain('Security alert');

    await press('{Tab}');
    expect(deepActiveElement()).toBe(box(page));
    expect(getComputedStyle(box(page)).boxShadow).not.toBe('none');
    expect(box(page).getAttribute('href')).toBe('#alerts');

    item(page).setAttribute('aria-label', 'Alerts');
    await settle();
    expect(await accessibleNames(page, 'link')).toEqual(['Alerts']);
  });

  test('changes its background when a link is hovered, but not when plain', async () => {
    const page = await mount(composed() + composed('href="#x"'));
    for (const [index, hovers] of [false, true].entries()) {
      const element = page.querySelectorAll('shadcn-item')[index];
      const bounds = element.getBoundingClientRect();
      await movePointer(bounds.x + 4, bounds.y + 4);
      await settle();
      for (const animation of part(element, 'item').getAnimations()) animation.finish();

      expect(getComputedStyle(part(element, 'item')).backgroundColor !== 'rgba(0, 0, 0, 0)').toBe(hovers);
    }
  });

  test('type="button" is a button that the keyboard presses', async () => {
    const page = await mount('<shadcn-item type="button">Settings</shadcn-item>');
    const clicks = vi.fn();
    item(page).addEventListener('click', clicks);

    expect(await accessibleNames(page, 'button')).toEqual(['Settings']);
    await press('{Tab}');
    await press('{Enter}');
    await press(' ');

    expect(clicks).toHaveBeenCalledTimes(2);
  });

  test('disabled: a link goes nowhere and a button cannot be pressed', async () => {
    const page = await mount('<shadcn-item href="#x" disabled>Link</shadcn-item><shadcn-item type="button" disabled>Button</shadcn-item>');

    await press('{Tab}');

    expect(deepActiveElement()).toBe(document.body);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'link' || node.role === 'button')).toMatchObject([
      { name: 'Link', disabled: true },
      { name: 'Button', disabled: true },
    ]);
  });
});

describe('shadcn-item, what 0.2.1 had', () => {
  test('shows its icon, content and suffix in a row', async () => {
    const page = await mount(`<div style="width: 300px"><shadcn-item>
      <span slot="icon">★</span>Starred <b>project</b><kbd slot="suffix">S</kbd></shadcn-item></div>`);

    expect(rect(page, '[slot="icon"]').right).toBeLessThan(rect(page, 'b').left);
    expect(rect(page, '[slot="suffix"]').right).toBeCloseTo(rect(page, 'shadcn-item').right - 13, 0);
    expect(rect(page, 'shadcn-item').height).toBeLessThan(48);
  });

  test('fires item-click, and nothing at all when disabled', async () => {
    const page = await mount('<shadcn-item>One</shadcn-item><shadcn-item disabled>Two</shadcn-item>');
    const itemClick = vi.fn();
    const plain = vi.fn();
    page.addEventListener('item-click', itemClick);
    page.addEventListener('click', plain);
    const [one, two] = page.querySelectorAll('shadcn-item');

    await click(one);
    part(two, 'item').click();

    expect(itemClick).toHaveBeenCalledOnce();
    expect(plain).toHaveBeenCalledOnce();
  });

  test('selected is marked and shaded', async () => {
    const page = await mount('<shadcn-item selected>Current</shadcn-item>');

    expect(box(page).getAttribute('aria-current')).toBe('true');
    expect(getComputedStyle(box(page)).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-item-group', () => {
  const group = (items: string) => `<shadcn-item-group aria-label="Alerts">${items}</shadcn-item-group>`;

  test('is a named list of its items', async () => {
    const page = await mount(group(`${composed()}<shadcn-item-separator></shadcn-item-separator>${composed('href="#x"')}`));

    expect(await accessibleNames(page, 'list')).toEqual(['Alerts']);
    expect((await roles(page)).filter((role) => role === 'listitem')).toHaveLength(2);
    expect(rect(page, 'shadcn-item-separator').height).toBe(17);
  });

  test('an item is a list item only while it is in a group', async () => {
    const page = await mount(group(composed()) + '<div id="out"></div>');
    const moved = item(page);

    get(page, '#out').append(moved);
    await settle();
    expect(moved.hasAttribute('role')).toBe(false);

    get(page, 'shadcn-item-group').append(moved);
    await settle();
    expect(moved.getAttribute('role')).toBe('listitem');
  });

  test('keeps a role the page set on an item', async () => {
    const page = await mount(group('<shadcn-item role="presentation">x</shadcn-item>'));

    expect(item(page).getAttribute('role')).toBe('presentation');
  });

  test.each([
    ['default', 16],
    ['sm', 10],
    ['xs', 8],
  ])('items of size %s are %ipx apart', async (size, gap) => {
    const page = await mount(group(composed(`size="${size}"`) + composed(`size="${size}"`)));
    const [first, second] = [...page.querySelectorAll('shadcn-item')].map((each) => each.getBoundingClientRect());

    expect(second.top - first.bottom).toBe(gap);
  });

  test.each(['default', 'outline', 'muted'])('%s items pass axe in light and dark, resting and hovered', async (variant) => {
    const page = await mount(
      group(`${composed(`variant="${variant}"`)}<shadcn-item-separator></shadcn-item-separator>${composed(`variant="${variant}" href="#x"`)}`),
    );
    expect(await axeViolations(page)).toEqual([]);

    const link = page.querySelectorAll('shadcn-item')[1].getBoundingClientRect();
    await movePointer(link.x + 4, link.y + 4);
    await settle();
    expect(await axeViolations(page)).toEqual([]);
  });
});
