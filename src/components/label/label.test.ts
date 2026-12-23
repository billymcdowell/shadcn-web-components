import { describe, expect, test } from 'vitest';
import { click, get, hasFocusWithin, mount } from '../../../test/helpers.js';
import '../input/index.js';
import './index.js';

describe('shadcn-label', () => {
  test.fails('clicking it focuses the shadcn-input it names', async () => {
    const page = await mount('<shadcn-label for="email">Email</shadcn-label><shadcn-input id="email"></shadcn-input>');

    await click(get(page, 'shadcn-label'));

    expect(hasFocusWithin(get(page, 'shadcn-input'))).toBe(true);
  });
});
