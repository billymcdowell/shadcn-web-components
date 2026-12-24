/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first list renders.
 */
import { beforeEach, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, part, press } from '../../../test/helpers.js';
import './index.js';
import type { Combobox } from './index.js';

beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

test('the list opens and closes with no animation under reduced motion', async () => {
  const page = await mount(`
      <shadcn-combobox aria-label="Fruit">
        <shadcn-combobox-input></shadcn-combobox-input>
        <shadcn-combobox-content><shadcn-combobox-item value="apple">Apple</shadcn-combobox-item></shadcn-combobox-content>
      </shadcn-combobox>
  `);
  const popup = part(get(page, 'shadcn-combobox-content'), 'content');
  get<Combobox>(page, 'shadcn-combobox').searchInput!.focus();

  await press('{ArrowDown}');
  expect(popup.getAnimations()).toHaveLength(0);
  expect(popup.checkVisibility({ visibilityProperty: true })).toBe(true);

  await press('{Escape}');

  expect(popup.checkVisibility({ visibilityProperty: true })).toBe(false);
});
