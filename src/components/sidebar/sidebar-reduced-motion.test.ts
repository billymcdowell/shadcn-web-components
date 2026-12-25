/*
 * On its own: WebKit does not apply a preference that changes after a style
 * sheet is in use, so it is set before anything mounts.
 */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { commands, page as screen } from 'vitest/browser';
import { get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { SidebarProvider } from './index.js';

const initial = { width: window.innerWidth, height: window.innerHeight };

beforeAll(async () => {
  await screen.viewport(1000, 700);
});

afterAll(() => screen.viewport(initial.width, initial.height));

describe('a sidebar with reduced motion', () => {
  test('opens and closes at once, and nothing pulses', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount(`
      <shadcn-sidebar-provider>
        <shadcn-sidebar collapsible="icon">
          <shadcn-sidebar-content>
            <shadcn-sidebar-group>
              <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
              <shadcn-sidebar-menu-skeleton show-icon></shadcn-sidebar-menu-skeleton>
            </shadcn-sidebar-group>
          </shadcn-sidebar-content>
        </shadcn-sidebar>
      </shadcn-sidebar-provider>
    `);
    await new Promise(requestAnimationFrame);
    const sidebar = get(page, 'shadcn-sidebar');
    const skeleton = get(page, 'shadcn-sidebar-menu-skeleton');

    get<SidebarProvider>(page, 'shadcn-sidebar-provider').open = false;
    await settle();

    expect(sidebar.getBoundingClientRect().width).toBe(48);
    expect(part(sidebar, 'container').getBoundingClientRect().width).toBe(48);
    expect(getComputedStyle(get(page, 'shadcn-sidebar-group-label')).visibility).toBe('hidden');
    expect(getComputedStyle(part(skeleton, 'text')).animationName).toBe('none');
    expect(getComputedStyle(part(skeleton, 'icon')).animationName).toBe('none');
  });
});
