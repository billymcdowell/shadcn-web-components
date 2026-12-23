import { describe, expect, test, vi } from 'vitest';
import { get, hasFocusWithin, mount, press, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';
import type { Popover } from './index.js';

describe('shadcn-popover', () => {
  test.fails('closing it from inside returns focus to the button that opened it', async () => {
    const page = await mount(`
      <shadcn-popover>
        <shadcn-popover-trigger><shadcn-button>Settings</shadcn-button></shadcn-popover-trigger>
        <shadcn-popover-content><input aria-label="Width" /></shadcn-popover-content>
      </shadcn-popover>
    `);
    const popover = get<Popover>(page, 'shadcn-popover');
    const input = get(page, 'input');

    await press('{Tab}');
    await press('{Enter}');
    expect(popover.open).toBe(true);
    await vi.waitFor(() => expect(input.checkVisibility()).toBe(true));
    input.focus();
    await press('{Escape}');
    await settle();
    expect(popover.open).toBe(false);

    expect(hasFocusWithin(get(page, 'shadcn-popover-trigger shadcn-button'))).toBe(true);
  });
});
