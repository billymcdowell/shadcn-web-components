import { describe, expect, test } from 'vitest';
import { get, mount } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-native-select in a form', () => {
  test.fails('the selected option is part of the form data', async () => {
    const page = await mount(`
      <form>
        <shadcn-native-select name="library" value="vue">
          <option value="lit">Lit</option>
          <option value="vue">Vue</option>
        </shadcn-native-select>
      </form>
    `);

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('library')).toEqual(['vue']);
  });
});
