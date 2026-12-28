import { describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-spinner with reduced motion', () => {
  test('fades in and out instead of turning', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount('<shadcn-spinner></shadcn-spinner>');

    const animations = part(get(page, 'shadcn-spinner'), 'spinner').getAnimations() as CSSAnimation[];

    expect(animations.map((each) => each.animationName)).toEqual(['shadcn-spinner-pulse']);
    expect(animations[0].effect?.getComputedTiming().iterations).toBe(Infinity);
    expect(getComputedStyle(part(get(page, 'shadcn-spinner'), 'spinner')).transform).toBe('none');
  });
});
