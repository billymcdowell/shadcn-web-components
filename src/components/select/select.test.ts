import { describe, expect, test } from 'vitest';
import { click, get, hasFocusWithin, mount, press } from '../../../test/helpers.js';
import './index.js';
import type { Select } from './index.js';

const options = `
  <shadcn-select>
    <shadcn-select-trigger><shadcn-select-value></shadcn-select-value></shadcn-select-trigger>
    <shadcn-select-content>
      <shadcn-select-item value="apple">Apple</shadcn-select-item>
      <shadcn-select-item value="banana">Banana</shadcn-select-item>
      <shadcn-select-item value="pear">Pear</shadcn-select-item>
    </shadcn-select-content>
  </shadcn-select>
`;

describe('shadcn-select', () => {
  test.fails('opening it moves focus to the first option', async () => {
    const page = await mount(options);

    await click(get(page, 'shadcn-select-trigger'));

    expect(hasFocusWithin(get(page, 'shadcn-select-item'))).toBe(true);
  });

  test.fails('typing the start of an option moves to it', async () => {
    const page = await mount(options);
    await click(get(page, 'shadcn-select-trigger'));
    // Focused by hand so that this does not also depend on the test above.
    get(page, 'shadcn-select-item').focus();

    await press('p');
    await press('{Enter}');

    expect(get<Select>(page, 'shadcn-select').value).toBe('pear');
  });
});
