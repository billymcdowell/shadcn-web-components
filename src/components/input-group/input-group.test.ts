import { describe, expect, test } from 'vitest';
import { get, mount, part } from '../../../test/helpers.js';
import '../input/index.js';
import './index.js';

describe('shadcn-input-group', () => {
  test.fails('without add-ons, the input fills the group', async () => {
    const page = await mount(
      '<div style="width: 300px"><shadcn-input-group><shadcn-input></shadcn-input></shadcn-input-group></div>',
    );
    const group = part(get(page, 'shadcn-input-group'), 'input-group');

    expect(get(page, 'shadcn-input').getBoundingClientRect().width).toBeCloseTo(group.clientWidth, 0);
  });
});
