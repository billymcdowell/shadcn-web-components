/*
 * On its own: WebKit does not apply a preference that changes after the style
 * sheet has been used, so it is set before anything mounts.
 */
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { click, get, mount, part, press } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

beforeAll(async () => {
  await commands.emulateMedia({ reducedMotion: 'reduce' });
});

describe('shadcn-drawer under reduced motion', () => {
  test('appears, moves between snap points and goes without moving', async () => {
    const page = await mount(`
      <shadcn-drawer snap-points="200px 400px">
        <shadcn-drawer-trigger><shadcn-button>Move goal</shadcn-button></shadcn-drawer-trigger>
        <shadcn-drawer-content>
          <shadcn-drawer-title>Daily goal</shadcn-drawer-title>
        </shadcn-drawer-content>
      </shadcn-drawer>
    `);
    await click(get(page, 'shadcn-button'));

    const content = get(page, 'shadcn-drawer-content');
    const dialog = content.shadowRoot!.querySelector('dialog')!;
    const shows = () => Math.round(innerHeight - part(content, 'content').getBoundingClientRect().top);
    expect(dialog.getAnimations({ subtree: true })).toEqual([]);
    expect(shows()).toBe(200);

    await click(part(content, 'swipe-handle'));
    expect(shows()).toBe(400);

    await press('{Escape}');
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });
});
