import { describe, expect, test, vi } from 'vitest';
import { axeViolations, click, deepActiveElement, get, hasFocusWithin, mount, part } from '../../../test/helpers.js';
import '../input/index.js';
import './index.js';
import type { Label } from './label.js';

describe('shadcn-label', () => {
  test('clicking it focuses the shadcn-input it names', async () => {
    const page = await mount('<shadcn-label for="email">Email</shadcn-label><shadcn-input id="email"></shadcn-input>');

    await click(get(page, 'shadcn-label'));

    expect(hasFocusWithin(get(page, 'shadcn-input'))).toBe(true);
    expect(get<Label>(page, 'shadcn-label').control).toBe(get(page, 'shadcn-input'));
  });

  test('clicking it checks the native checkbox it names', async () => {
    const page = await mount('<shadcn-label for="terms">Terms</shadcn-label><input type="checkbox" id="terms">');

    await click(get(page, 'shadcn-label'));

    expect(get<HTMLInputElement>(page, 'input').checked).toBe(true);
    expect(deepActiveElement()).toBe(get(page, 'input'));
  });

  test('clicking a control or a link inside it does not click twice', async () => {
    const page = await mount(
      '<shadcn-label><input type="checkbox"> Agree to the <a href="#terms">terms</a></shadcn-label>',
    );
    const box = get<HTMLInputElement>(page, 'input');
    const clicks = vi.fn();
    box.addEventListener('click', clicks);

    await click(box);
    expect(box.checked).toBe(true);
    await click(get(page, 'a'));

    expect(clicks).toHaveBeenCalledOnce();
    history.replaceState(null, '', location.pathname + location.search);
  });

  test('does nothing when for names no control', async () => {
    const page = await mount('<shadcn-label for="text">Text</shadcn-label><div id="text"></div>');
    const clicks = vi.fn();
    get(page, 'div').addEventListener('click', clicks);

    await click(get(page, 'shadcn-label'));

    expect(clicks).not.toHaveBeenCalled();
  });

  test('has no accessibility violations with the input it names', async () => {
    const page = await mount('<shadcn-label for="a">Name</shadcn-label><shadcn-input id="a"></shadcn-input>');

    expect(part(get(page, 'shadcn-label'), 'label')).toBeDefined();
    expect(await axeViolations(page)).toEqual([]);
  });
});
