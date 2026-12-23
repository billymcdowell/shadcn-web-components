import { describe, expect, test, vi } from 'vitest';
import { click, get, hasFocusWithin, mount, part, press } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-input in a form', () => {
  test.fails('Enter submits the form', async () => {
    const page = await mount(
      '<form><shadcn-input name="q"></shadcn-input><button type="submit">Search</button></form>',
    );
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);

    await click(part(get(page, 'shadcn-input'), 'input'));
    await press('shoes{Enter}');

    expect(submit).toHaveBeenCalledOnce();
  });

  test.fails('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-input name="email" value="ada@example.com"></shadcn-input></form>');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('email')).toEqual(['ada@example.com']);
  });

  test.fails('an empty required input makes the form invalid', async () => {
    const page = await mount('<form><shadcn-input name="email" required></shadcn-input></form>');

    expect(get<HTMLFormElement>(page, 'form').checkValidity()).toBe(false);
  });

  test.fails('typed text is valid when no pattern is set', async () => {
    const page = await mount('<shadcn-input></shadcn-input>');
    const input = part<HTMLInputElement>(get(page, 'shadcn-input'), 'input');

    await click(input);
    await press('hello');

    expect(input.value).toBe('hello');
    expect(input.validity.patternMismatch).toBe(false);
  });
});

describe('shadcn-input with a native label', () => {
  test.fails('clicking the label focuses the input', async () => {
    const page = await mount('<label for="email">Email</label><shadcn-input id="email"></shadcn-input>');

    await click(get(page, 'label'));

    expect(hasFocusWithin(get(page, 'shadcn-input'))).toBe(true);
  });
});
