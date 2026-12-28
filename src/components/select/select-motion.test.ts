/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first list renders.
 */
import { beforeEach, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part, press } from '../../../test/helpers.js';
import './index.js';

beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

test('the list opens and closes with no animation under reduced motion', async () => {
  const page = await mount(`
      <shadcn-select aria-label="Fruit">
        <shadcn-select-trigger></shadcn-select-trigger>
        <shadcn-select-content><shadcn-select-item value="apple">Apple</shadcn-select-item></shadcn-select-content>
      </shadcn-select>
  `);
  const popup = part(get(page, 'shadcn-select-content'), 'content');
  part<HTMLButtonElement>(get(page, 'shadcn-select-trigger'), 'trigger').focus();

  await press('{ArrowDown}');
  expect(popup.getAnimations()).toHaveLength(0);
  expect(popup.checkVisibility({ visibilityProperty: true })).toBe(true);

  await press('{Escape}');

  expect(popup.checkVisibility({ visibilityProperty: true })).toBe(false);
});
