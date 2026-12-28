/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet is
 * in use, so it has to be set before the first panel renders.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Collapsible } from './index.js';

describe('shadcn-collapsible under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test('opens and closes at once', async () => {
    const page = await mount(`
      <shadcn-collapsible>
        <shadcn-collapsible-trigger>Details</shadcn-collapsible-trigger>
        <shadcn-collapsible-content><p>More to read</p></shadcn-collapsible-content>
      </shadcn-collapsible>`);
    const root = get<Collapsible>(page, 'shadcn-collapsible');
    const panel = part(get(page, 'shadcn-collapsible-content'), 'panel');

    root.open = true;
    await settle();
    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getBoundingClientRect().height).toBeGreaterThan(10);

    root.open = false;
    await settle();
    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getBoundingClientRect().height).toBe(0);
  });
});
