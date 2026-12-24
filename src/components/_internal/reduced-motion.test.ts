/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first overlay renders.
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { click, get, hasFocusWithin, mount, part, press } from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../dropdown-menu/index.js';
import '../popover/index.js';
import '../sheet/index.js';

const overlays = [
  ['shadcn-dialog', 'content'],
  ['shadcn-sheet', 'content'],
  ['shadcn-popover', 'content'],
] as const;

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test.each(overlays)('%s opens and closes with no animation', async (tag, panel) => {
    const page = await mount(`
      <${tag}>
        <${tag}-trigger><shadcn-button>Open</shadcn-button></${tag}-trigger>
        <${tag}-content><input aria-label="Name" /></${tag}-content>
      </${tag}>
    `);
    const trigger = get(page, `${tag}-trigger shadcn-button`);
    const content = get(page, `${tag}-content`);
    await click(trigger);
    expect(part(content, panel).getAnimations()).toHaveLength(0);
    expect(part(content, panel).checkVisibility({ visibilityProperty: true })).toBe(true);

    await press('{Escape}');

    expect(part(content, panel).checkVisibility({ visibilityProperty: true })).toBe(false);
    expect(hasFocusWithin(trigger)).toBe(true);
  });

  test('shadcn-dropdown-menu and its submenu open and close with no animation', async () => {
    const page = await mount(`
      <shadcn-dropdown-menu>
        <shadcn-dropdown-menu-trigger><shadcn-button>Open</shadcn-button></shadcn-dropdown-menu-trigger>
        <shadcn-dropdown-menu-content>
          <shadcn-dropdown-menu-sub>
            <shadcn-dropdown-menu-sub-trigger>More</shadcn-dropdown-menu-sub-trigger>
            <shadcn-dropdown-menu-sub-content>
              <shadcn-dropdown-menu-item>Inside</shadcn-dropdown-menu-item>
            </shadcn-dropdown-menu-sub-content>
          </shadcn-dropdown-menu-sub>
        </shadcn-dropdown-menu-content>
      </shadcn-dropdown-menu>
    `);
    const trigger = get(page, 'shadcn-dropdown-menu-trigger shadcn-button');
    const menu = part(get(page, 'shadcn-dropdown-menu-content'), 'content');
    const submenu = part(get(page, 'shadcn-dropdown-menu-sub-content'), 'content');
    const shown = (panel: Element) => panel.checkVisibility({ visibilityProperty: true });
    trigger.focus();
    await press('{Enter}');
    await vi.waitFor(() => expect(shown(menu)).toBe(true));
    expect(menu.getAnimations()).toHaveLength(0);

    await press('{ArrowRight}');
    await vi.waitFor(() => expect(shown(submenu)).toBe(true));
    expect(submenu.getAnimations()).toHaveLength(0);

    await press('{Escape}');
    expect(shown(submenu)).toBe(false);
    await press('{Escape}');

    expect(shown(menu)).toBe(false);
    expect(hasFocusWithin(trigger)).toBe(true);
  });
});
