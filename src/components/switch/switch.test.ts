import { describe, expect, test } from 'vitest';
import { accessibleNames, get, mount } from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';

describe('shadcn-switch', () => {
  test.fails('a checked switch is part of the form data', async () => {
    const page = await mount('<form><shadcn-switch name="wifi" value="yes" checked></shadcn-switch></form>');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('wifi')).toEqual(['yes']);
  });

  test.fails('a shadcn-label pointing at it names it', async () => {
    const page = await mount(
      '<shadcn-switch id="alerts"></shadcn-switch><shadcn-label for="alerts">Notifications</shadcn-label>',
    );

    expect(await accessibleNames(page, 'switch')).toEqual(['Notifications']);
  });
});
