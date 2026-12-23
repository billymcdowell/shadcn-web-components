import { describe, expect, test } from 'vitest';
import { get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-alert', () => {
  test.fails('without an icon, its text is not indented', async () => {
    const page = await mount('<shadcn-alert><shadcn-alert-title>Heads up</shadcn-alert-title></shadcn-alert>');
    const box = part(get(page, 'shadcn-alert'), 'alert');
    const style = getComputedStyle(box);
    const contentStart =
      box.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);

    expect(get(page, 'shadcn-alert-title').getBoundingClientRect().left).toBeCloseTo(contentStart, 0);
  });
});
