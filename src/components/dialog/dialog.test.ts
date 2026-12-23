import { describe, expect, test } from 'vitest';
import { accessibleNames, click, get, hasFocusWithin, mount, part, press } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';
import type { Dialog } from './index.js';

describe('shadcn-dialog', () => {
  test.fails('its title is its name', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-header><shadcn-dialog-title>Edit profile</shadcn-dialog-title></shadcn-dialog-header>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);

    expect(await accessibleNames(page, 'dialog')).toEqual(['Edit profile']);
  });

  test.fails('closing it returns focus to the button that opened it', async () => {
    const page = await mount(`
      <shadcn-dialog>
        <shadcn-dialog-trigger><shadcn-button>Open</shadcn-button></shadcn-dialog-trigger>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Edit profile</shadcn-dialog-title>
          <button>Save</button>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    const dialog = get<Dialog>(page, 'shadcn-dialog');

    await press('{Tab}');
    await press('{Enter}');
    expect(dialog.open).toBe(true);
    await press('{Escape}');
    expect(dialog.open).toBe(false);

    expect(hasFocusWithin(get(page, 'shadcn-dialog-trigger shadcn-button'))).toBe(true);
  });

  test.fails('Escape closes only the top one of two nested dialogs', async () => {
    const page = await mount(`
      <shadcn-dialog id="outer" open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Outer</shadcn-dialog-title>
          <shadcn-dialog id="inner">
            <shadcn-dialog-trigger><shadcn-button>Open inner</shadcn-button></shadcn-dialog-trigger>
            <shadcn-dialog-content><shadcn-dialog-title>Inner</shadcn-dialog-title></shadcn-dialog-content>
          </shadcn-dialog>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    const inner = get<Dialog>(page, '#inner');

    await click(part(get(page, '#inner shadcn-button'), 'button'));
    expect(inner.open).toBe(true);
    await press('{Escape}');

    expect(inner.open).toBe(false);
    expect(get<Dialog>(page, '#outer').open).toBe(true);
  });
});
