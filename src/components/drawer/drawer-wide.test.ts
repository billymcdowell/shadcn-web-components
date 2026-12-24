/*
 * On its own: WebKit does not apply a media query that starts to match after the
 * style sheet has been used, so the wide viewport is set before anything mounts.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { page as screen } from 'vitest/browser';
import { click, get, mount, part, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

beforeAll(async () => {
  await screen.viewport(800, 600);
});

async function opened(direction: string) {
  const page = await mount(`
    <shadcn-drawer swipe-direction="${direction}">
      <shadcn-drawer-trigger><shadcn-button>Move goal</shadcn-button></shadcn-drawer-trigger>
      <shadcn-drawer-content>
        <shadcn-drawer-header><shadcn-drawer-title>Daily goal</shadcn-drawer-title></shadcn-drawer-header>
      </shadcn-drawer-content>
    </shadcn-drawer>
  `);
  await click(get(page, 'shadcn-button'));
  await settle();
  return page;
}

describe('shadcn-drawer on a wide screen', () => {
  test('at the bottom, puts its header at the start', async () => {
    const page = await opened('down');

    const header = get(page, 'shadcn-drawer-header').shadowRoot!.querySelector('div')!;
    expect(getComputedStyle(header).textAlign).toBe('start');
  });

  test.each(['left', 'right'])('at the %s, is 24rem wide', async (direction) => {
    const page = await opened(direction);

    expect(part(get(page, 'shadcn-drawer-content'), 'content').offsetWidth).toBe(384);
  });
});
