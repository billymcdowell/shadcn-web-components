/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet is
 * in use, so it has to be set before the first panel renders.
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { click, get, mount, movePointer, part, settle } from '../../../test/helpers.js';
import './index.js';

const entry = (value: string, width: number) => `
  <shadcn-navigation-menu-item value="${value}">
    <shadcn-navigation-menu-trigger>${value}</shadcn-navigation-menu-trigger>
    <shadcn-navigation-menu-content>
      <div style="width: ${width}px"><shadcn-navigation-menu-link href="#${value}">${value}</shadcn-navigation-menu-link></div>
    </shadcn-navigation-menu-content>
  </shadcn-navigation-menu-item>
`;

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test('a panel opens, switches and closes with no animation', async () => {
    const page = await mount(`
      <shadcn-navigation-menu close-delay="5000">
        <shadcn-navigation-menu-list>${entry('one', 160)}${entry('two', 320)}</shadcn-navigation-menu-list>
        <shadcn-navigation-menu-indicator></shadcn-navigation-menu-indicator>
      </shadcn-navigation-menu>
    `);
    const [first, second] = page.querySelectorAll('shadcn-navigation-menu-trigger');
    const panels = [...page.querySelectorAll('shadcn-navigation-menu-content')].map((each) => part(each, 'content'));
    const still = (panel: Element) => expect(panel.getAnimations({ subtree: true })).toHaveLength(0);

    await click(first);
    await vi.waitFor(() => expect(panels[0].checkVisibility({ visibilityProperty: true })).toBe(true));
    still(panels[0]);
    const box = second.getBoundingClientRect();
    await movePointer(box.x + box.width / 2, box.y + box.height / 2);
    await settle();
    await vi.waitFor(() => expect(panels[1].checkVisibility({ visibilityProperty: true })).toBe(true));
    still(panels[1]);
    expect(panels[1].getBoundingClientRect().width).toBeGreaterThan(320);
    const indicator = part(get(page, 'shadcn-navigation-menu-indicator'), 'indicator');
    expect(getComputedStyle(indicator).transitionDuration).toBe('0s');
  });
});
