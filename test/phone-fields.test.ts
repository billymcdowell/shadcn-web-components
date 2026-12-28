import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page as screen } from 'vitest/browser';
import { mount } from './helpers.ts';

// Globs, so that a new component is covered without editing this file.
import.meta.glob(['../src/components/*/index.ts', '../src/ai/*/index.ts'], { eager: true });
const demos = import.meta.glob<string>(['../src/components/*/demo.html', '../src/ai/*/demo.html'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** Fields that no demo shows. */
const others = {
  'a native input in an input group': '<shadcn-input-group><input aria-label="Name"></shadcn-input-group>',
  'a native select in an input group':
    '<shadcn-input-group><select aria-label="Unit"><option>kg</option></select></shadcn-input-group>',
  'a combobox with chips':
    '<shadcn-combobox multiple><shadcn-combobox-chips><shadcn-combobox-chips-input aria-label="Tags"></shadcn-combobox-chips-input></shadcn-combobox-chips></shadcn-combobox>',
  'a date picker to type in': '<shadcn-date-picker editable aria-label="Day"></shadcn-date-picker>',
  'a small native select':
    '<shadcn-native-select size="sm" aria-label="Unit"><option value="kg">kg</option></shadcn-native-select>',
};

const typed = 'input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=hidden]), textarea, select';

/** What the browser scrolls and zooms to when it takes focus. Safari leaves a see-through one alone. */
function fields(root: ParentNode): Element[] {
  return [...root.querySelectorAll('*')].flatMap((element) => [
    ...(element.matches(typed) && getComputedStyle(element).opacity !== '0' ? [element] : []),
    ...(element.shadowRoot ? fields(element.shadowRoot) : []),
  ]);
}

describe('on a phone, where Safari zooms in on a field with text under 16px', () => {
  const { innerWidth, innerHeight } = window;
  beforeAll(() => screen.viewport(390, 800));
  afterAll(() => screen.viewport(innerWidth, innerHeight));

  test('the fields are found', async () => {
    const page = await mount(Object.values(others).join(''));
    expect(fields(page)).toHaveLength(Object.keys(others).length);
  });

  test.each(
    [...Object.entries(demos), ...Object.entries(others)].filter(([, markup]) => /shadcn-/.test(markup)),
  )('%s has none', async (_, markup) => {
    const page = await mount(markup);
    const small = fields(page).filter((field) => parseFloat(getComputedStyle(field).fontSize) < 16);
    expect(small.map((field) => `${(field.getRootNode() as ShadowRoot).host?.localName}: ${field.localName}`)).toEqual([]);
  });
});
