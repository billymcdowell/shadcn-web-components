/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first overlay renders.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { click, get, hasFocusWithin, mount, part, press } from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../popover/index.js';
import '../sheet/index.js';

const overlays = [
  ['shadcn-dialog', 'content'],
  ['shadcn-sheet', 'content'],
  ['shadcn-popover', 'content'],
] as const;

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test.each(overlays)('%s opens and closes with no animation', async (tag, panel) => {
    const page = await mount(`
      <${tag}>
        <${tag}-trigger><shadcn-button>Open</shadcn-button></${tag}-trigger>
        <${tag}-content><input aria-label="Name" /></${tag}-content>
      </${tag}>
    `);
    const trigger = get(page, `${tag}-trigger shadcn-button`);
    const content = get(page, `${tag}-content`);
    await click(trigger);
    expect(part(content, panel).getAnimations()).toHaveLength(0);
    expect(part(content, panel).checkVisibility({ visibilityProperty: true })).toBe(true);

    await press('{Escape}');

    expect(part(content, panel).checkVisibility({ visibilityProperty: true })).toBe(false);
    expect(hasFocusWithin(trigger)).toBe(true);
  });
});
