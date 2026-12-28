import { describe, expect, test } from 'vitest';
import { deepActiveElement, mount, userEvent } from './helpers.ts';

import.meta.glob('../src/components/*/index.ts', { eager: true });

describe('an invalid control', () => {
  test.each([
    ['button', '<shadcn-button aria-invalid="true">Save</shadcn-button>'],
    ['toggle', '<shadcn-toggle aria-invalid="true">Bold</shadcn-toggle>'],
    ['checkbox', '<shadcn-checkbox aria-invalid="true" label="Terms"></shadcn-checkbox>'],
    ['switch', '<shadcn-switch aria-invalid="true" label="Email"></shadcn-switch>'],
    ['input', '<shadcn-input aria-invalid="true"></shadcn-input>'],
    ['textarea', '<shadcn-textarea aria-invalid="true"></shadcn-textarea>'],
    ['native select', '<shadcn-native-select aria-invalid="true"><option>A</option></shadcn-native-select>'],
    [
      'select',
      '<shadcn-select aria-invalid="true"><shadcn-select-trigger><shadcn-select-value></shadcn-select-value></shadcn-select-trigger></shadcn-select>',
    ],
  ])('shows that the focus is on it: %s', async (_name, markup) => {
    await mount(markup);
    await userEvent.keyboard('{Tab}');
    const control = deepActiveElement() as HTMLElement;
    const ring = async () => {
      await Promise.all(control.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(control).boxShadow;
    };
    expect(control.getAttribute('aria-invalid')).toBe('true');
    const focused = await ring();

    control.blur();

    expect(await ring()).not.toBe(focused);
  });
});
