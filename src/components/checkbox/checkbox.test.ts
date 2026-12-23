import { describe, expect, test } from 'vitest';
import { accessibleNames, get, mount } from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';

describe('shadcn-checkbox', () => {
  test.fails('a checked box is part of the form data', async () => {
    const page = await mount('<form><shadcn-checkbox name="terms" value="accepted" checked></shadcn-checkbox></form>');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('terms')).toEqual(['accepted']);
  });

  test.fails('the text inside it is its name', async () => {
    const page = await mount('<shadcn-checkbox>Accept the terms</shadcn-checkbox>');

    expect(await accessibleNames(page, 'checkbox')).toEqual(['Accept the terms']);
  });

  test.fails('a shadcn-label pointing at it names it', async () => {
    const page = await mount(
      '<shadcn-checkbox id="terms"></shadcn-checkbox><shadcn-label for="terms">Accept the terms</shadcn-label>',
    );

    expect(await accessibleNames(page, 'checkbox')).toEqual(['Accept the terms']);
  });
});
