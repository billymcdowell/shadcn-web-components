import { describe, expect, test } from 'vitest';
import { click, get, isHittable, mount } from '../../../test/helpers.js';
import './index.js';

const menubar = `
  <shadcn-menubar>
    <shadcn-menubar-menu>
      <shadcn-menubar-trigger>File</shadcn-menubar-trigger>
      <shadcn-menubar-content>
        <shadcn-menubar-item>New</shadcn-menubar-item>
        <shadcn-menubar-item>Open</shadcn-menubar-item>
        <shadcn-menubar-item>Print</shadcn-menubar-item>
      </shadcn-menubar-content>
    </shadcn-menubar-menu>
  </shadcn-menubar>
`;

const lastItem = (page: Element) => get(page, 'shadcn-menubar-item:last-of-type');

describe('shadcn-menubar', () => {
  test.fails('its menus are not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${menubar}</div>`);

    await click(get(page, 'shadcn-menubar-trigger'));

    expect(isHittable(lastItem(page))).toBe(true);
  });

  test.fails('its menus stay on screen at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${menubar}</div>`);

    await click(get(page, 'shadcn-menubar-trigger'));

    expect(lastItem(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  });
});
