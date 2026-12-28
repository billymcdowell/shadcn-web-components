import { describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-skeleton with reduced motion', () => {
  test('does not pulse', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount('<shadcn-skeleton variant="text"></shadcn-skeleton>');

    expect(part(get(page, 'shadcn-skeleton'), 'skeleton').getAnimations()).toEqual([]);
  });
});
