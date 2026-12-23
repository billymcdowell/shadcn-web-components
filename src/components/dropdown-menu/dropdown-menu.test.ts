import { describe, expect, test } from 'vitest';
import {
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

const menu = (content: string) => `
  <shadcn-dropdown-menu>
    <shadcn-dropdown-menu-trigger><shadcn-button>Options</shadcn-button></shadcn-dropdown-menu-trigger>
    <shadcn-dropdown-menu-content>${content}</shadcn-dropdown-menu-content>
  </shadcn-dropdown-menu>
`;

const threeItems = `
  <shadcn-dropdown-menu-item>Profile</shadcn-dropdown-menu-item>
  <shadcn-dropdown-menu-item>Billing</shadcn-dropdown-menu-item>
  <shadcn-dropdown-menu-item>Sign out</shadcn-dropdown-menu-item>
`;

const trigger = (page: Element) => get(page, 'shadcn-dropdown-menu-trigger shadcn-button');
const lastItem = (page: Element) => get(page, 'shadcn-dropdown-menu-item:last-of-type');

describe('shadcn-dropdown-menu', () => {
  test.fails('its trigger is a single Tab stop', async () => {
    const page = await mount(`<button>Before</button>${menu(threeItems)}<button>After</button>`);
    const [before, after] = page.querySelectorAll<HTMLButtonElement>(':scope > button');
    before.focus();

    await press('{Tab}');
    expect(hasFocusWithin(get(page, 'shadcn-dropdown-menu-trigger'))).toBe(true);
    await press('{Tab}');

    expect(deepActiveElement()).toBe(after);
  });

  test.fails('is not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${menu(threeItems)}</div>`);

    await click(trigger(page));

    expect(isHittable(lastItem(page))).toBe(true);
  });

  test.fails('stays on screen when opened at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${menu(threeItems)}</div>`);

    await click(trigger(page));

    expect(lastItem(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  test.fails('stays open while text is selected in an input inside it', async () => {
    const page = await mount(menu('<input aria-label="Filter" value="billing address" />'));
    const input = get<HTMLInputElement>(page, 'input');
    await click(trigger(page));
    expect(input.checkVisibility()).toBe(true);

    await userEvent.dblClick(input);
    await settle();

    expect(input.checkVisibility()).toBe(true);
  });

  test.fails('right to left, lines the menu up with the right edge of its trigger', async () => {
    const page = await mount(`<div dir="rtl">${menu(threeItems)}</div>`);

    await click(trigger(page));
    const panel = get(get(page, 'shadcn-dropdown-menu-content').shadowRoot!, '[role="menu"]');

    const offset = panel.getBoundingClientRect().right - trigger(page).getBoundingClientRect().right;

    // Room for the opening animation, which scales the panel by a few pixels.
    expect(Math.abs(offset)).toBeLessThan(8);
  });
});
