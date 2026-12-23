import { describe, expect, test } from 'vitest';
import { get, mount } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-radio-group in a form', () => {
  test.fails('the selected value is part of the form data', async () => {
    const page = await mount(`
      <form>
        <shadcn-radio-group name="size" value="large">
          <shadcn-radio value="small"></shadcn-radio>
          <shadcn-radio value="large"></shadcn-radio>
        </shadcn-radio-group>
      </form>
    `);

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('size')).toEqual(['large']);
  });
});
