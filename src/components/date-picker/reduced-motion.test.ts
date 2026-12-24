// In a file of its own: WebKit does not apply a preference changed halfway through one.
import { beforeAll, expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { click, get, mount, part } from '../../../test/helpers.js';
import './index.js';

beforeAll(async () => {
  await commands.emulateMedia({ reducedMotion: 'reduce' });
});

test('the popover does not move under reduced motion', async () => {
  const page = await mount('<shadcn-date-picker></shadcn-date-picker>');
  const host = get(page, 'shadcn-date-picker');

  await click(part(host, 'trigger'));

  const surface = host.shadowRoot!.querySelector('shadcn-popover-content')!.shadowRoot!.querySelector('[part~="content"]')!;
  await vi.waitFor(() => expect(surface.matches(':popover-open')).toBe(true));
  expect(surface.getAnimations({ subtree: true })).toHaveLength(0);
});
