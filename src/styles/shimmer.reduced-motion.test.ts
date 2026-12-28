/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first one is.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount } from '../../test/helpers.js';
import { paint } from '../../test/paint.js';
import { shimmer } from './shimmer.js';

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test('a shimmer is plain, still text', async () => {
    const page = await mount(`<style>${shimmer.cssText}
      p { display: inline-block; font: 600 24px/32px monospace }
    </style><p class="shimmer">Generating response</p>`);
    const text = get(page, 'p');
    const style = getComputedStyle(text);

    expect(text.getAnimations()).toHaveLength(0);
    expect(style.backgroundImage).toBe('none');
    expect(style.getPropertyValue('-webkit-text-fill-color')).toBe(style.color);
    expect((await paint(text)).marked()).toBeGreaterThan(200);
  });
});
