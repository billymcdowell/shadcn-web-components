/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first one is.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount } from '../../../test/helpers.js';
import './index.js';

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test('the bars come and go without fading', async () => {
    const page = await mount(
      '<shadcn-scroll-area type="hover" style="height: 50px"><div style="height: 200px"></div></shadcn-scroll-area>',
    );
    const bar = get(page, 'shadcn-scroll-area').shadowRoot!.querySelector('shadcn-scroll-bar')!;

    expect(getComputedStyle(bar).transitionDuration).toBe('0s');
  });
});
