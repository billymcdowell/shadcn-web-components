import { describe, expect, test } from 'vitest';
import { get, mount, settle, userEvent } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-context-menu', () => {
  test.fails('stays on screen when opened near the bottom of the window', async () => {
    const page = await mount(`
      <div style="position: fixed; bottom: 0; left: 0">
        <shadcn-context-menu>
          <div style="width: 100px; height: 40px">Right-click here</div>
          <shadcn-context-menu-content slot="menu">
            <shadcn-context-menu-item>Back</shadcn-context-menu-item>
            <shadcn-context-menu-item>Forward</shadcn-context-menu-item>
            <shadcn-context-menu-item>Reload</shadcn-context-menu-item>
            <shadcn-context-menu-item>Print</shadcn-context-menu-item>
          </shadcn-context-menu-content>
        </shadcn-context-menu>
      </div>
    `);

    await userEvent.click(get(page, 'shadcn-context-menu > div'), { button: 'right' });
    await settle();
    const last = get(page, 'shadcn-context-menu-item:last-of-type').getBoundingClientRect();

    expect(last.height).toBeGreaterThan(0);
    expect(last.bottom).toBeLessThanOrEqual(window.innerHeight);
  });
});
