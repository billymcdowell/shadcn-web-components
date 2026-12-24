import { describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-progress with reduced motion', () => {
  test('an indeterminate bar fades instead of sliding', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount('<shadcn-progress indeterminate></shadcn-progress>');
    const indicator = part(get(page, 'shadcn-progress'), 'indicator');

    expect((indicator.getAnimations() as CSSAnimation[]).map((each) => each.animationName)).toEqual([
      'shadcn-progress-pulse',
    ]);
    expect(indicator.getBoundingClientRect().width).toBeGreaterThan(0);
  });
});
