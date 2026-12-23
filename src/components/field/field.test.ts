import { describe, expect, test } from 'vitest';
import { accessibleNames, mount } from '../../../test/helpers.js';
import '../input/index.js';
import '../label/index.js';
import './index.js';

describe('shadcn-field', () => {
  test.fails('its label attribute names the input inside it', async () => {
    const page = await mount('<shadcn-field label="Email"><shadcn-input></shadcn-input></shadcn-field>');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Email']);
  });

  test.fails('a shadcn-label pointing at the input names it', async () => {
    const page = await mount(`
      <shadcn-field>
        <shadcn-label for="email">Email</shadcn-label>
        <shadcn-input id="email"></shadcn-input>
      </shadcn-field>
    `);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Email']);
  });
});
