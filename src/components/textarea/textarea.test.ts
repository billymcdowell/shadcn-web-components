import { describe, expect, test } from 'vitest';
import { get, mount } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-textarea in a form', () => {
  test.fails('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-textarea name="bio" value="Hello"></shadcn-textarea></form>');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('bio')).toEqual(['Hello']);
  });
});
