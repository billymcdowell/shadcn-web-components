import { describe, expect, test } from 'vitest';
import { click, get, isHittable, mount } from '../../../test/helpers.js';
import './index.js';

const navigation = `
  <shadcn-navigation-menu>
    <shadcn-navigation-menu-list>
      <shadcn-navigation-menu-item>
        <shadcn-navigation-menu-trigger>Products</shadcn-navigation-menu-trigger>
        <shadcn-navigation-menu-content>
          <shadcn-navigation-menu-link href="#one">One</shadcn-navigation-menu-link>
          <shadcn-navigation-menu-link href="#two">Two</shadcn-navigation-menu-link>
          <shadcn-navigation-menu-link href="#three">Three</shadcn-navigation-menu-link>
        </shadcn-navigation-menu-content>
      </shadcn-navigation-menu-item>
    </shadcn-navigation-menu-list>
  </shadcn-navigation-menu>
`;

const lastLink = (page: Element) => get(page, 'shadcn-navigation-menu-link:last-of-type');

describe('shadcn-navigation-menu', () => {
  test.fails('its panel is not clipped by a parent with overflow: hidden', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 3rem">${navigation}</div>`);

    await click(get(page, 'shadcn-navigation-menu-trigger'));

    expect(isHittable(lastLink(page))).toBe(true);
  });

  test.fails('its panel stays on screen at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${navigation}</div>`);

    await click(get(page, 'shadcn-navigation-menu-trigger'));

    expect(lastLink(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  });
});
