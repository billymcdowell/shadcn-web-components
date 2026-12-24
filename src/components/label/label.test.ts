import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  settle,
} from '../../../test/helpers.js';
import '../input/index.js';
import './index.js';
import type { Label } from './label.js';

const opacity = (label: Element) => getComputedStyle(part(label, 'label')).opacity;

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
    expect(get(page, 'div').hasAttribute('aria-labelledby')).toBe(false);
  });

  test('has no accessibility violations with the input it names', async () => {
    const page = await mount('<shadcn-label for="a">Name</shadcn-label><shadcn-input id="a"></shadcn-input>');

    expect(part(get(page, 'shadcn-label'), 'label')).toBeDefined();
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('the name shadcn-label gives', () => {
  test('names the native control it points at', async () => {
    const page = await mount(`
      <shadcn-label for="n">Name</shadcn-label><input id="n">
      <shadcn-label for="c">Country</shadcn-label><select id="c"><option>Spain</option></select>
      <shadcn-label for="b">Biography</shadcn-label><textarea id="b"></textarea>
    `);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Name', 'Biography']);
    expect(await accessibleNames(page, 'combobox')).toEqual(['Country']);
  });

  test('names a native control inside it, without that control’s value', async () => {
    const page = await mount('<shadcn-label>Amount <input value="42"></shadcn-label>');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Amount']);
  });

  test('keeps the names of native labels beside it', async () => {
    const page = await mount('<label for="n">Full</label><shadcn-label for="n">name</shadcn-label><input id="n">');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Full name']);
  });

  test('leaves a name the page gave the control', async () => {
    const page = await mount('<shadcn-label for="n">Name</shadcn-label><input id="n" aria-label="Nickname">');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Nickname']);

    get(page, 'input').removeAttribute('aria-label');
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['Name']);

    get(page, 'input').setAttribute('aria-label', 'Alias');
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['Alias']);
  });

  test('follows a control added later, a new for, and its own removal', async () => {
    const page = await mount('<shadcn-label for="late">Late</shadcn-label>');
    page.insertAdjacentHTML('beforeend', '<input id="late"><input id="other">');
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['Late', '']);

    get(page, 'shadcn-label').setAttribute('for', 'other');
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['', 'Late']);

    get(page, 'shadcn-label').remove();
    await settle();
    expect(await accessibleNames(page, 'textbox')).toEqual(['', '']);
    expect(get(page, '#other').hasAttribute('aria-labelledby')).toBe(false);
  });
});

describe('shadcn-label beside a disabled control', () => {
  test.each([
    ['a native input', '<input id="x" disabled>'],
    ['a shadcn-input', '<shadcn-input id="x" disabled></shadcn-input>'],
  ])('is muted beside %s', async (_name, control) => {
    const page = await mount(`<shadcn-label for="x">Name</shadcn-label>${control}`);

    expect(opacity(get(page, 'shadcn-label'))).toBe('0.5');
  });

  test('follows the control as it is disabled and enabled', async () => {
    const page = await mount('<shadcn-label for="x">Name</shadcn-label><shadcn-input id="x"></shadcn-input>');
    const label = get(page, 'shadcn-label');
    expect(opacity(label)).toBe('1');

    get(page, 'shadcn-input').setAttribute('disabled', '');
    await settle();
    expect(opacity(label)).toBe('0.5');

    get(page, 'shadcn-input').removeAttribute('disabled');
    await settle();
    expect(opacity(label)).toBe('1');
  });

  test('is muted inside a disabled fieldset or group', async () => {
    const page = await mount(`
      <fieldset><shadcn-label for="x">Name</shadcn-label><input id="x"></fieldset>
      <div data-disabled="true"><shadcn-label>Other</shadcn-label></div>
    `);
    const [first, second] = page.querySelectorAll('shadcn-label');
    expect(opacity(second)).toBe('0.5');

    get<HTMLFieldSetElement>(page, 'fieldset').disabled = true;
    await settle();
    expect(opacity(first)).toBe('0.5');
  });
});
