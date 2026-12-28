import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { Textarea } from './textarea.js';

const host = (page: Element) => get<Textarea>(page, 'shadcn-textarea');
const inner = (page: Element) => part<HTMLTextAreaElement>(host(page), 'textarea');
const data = (page: Element, name = 'bio') => new FormData(get<HTMLFormElement>(page, 'form')).getAll(name);
const height = (page: Element) => inner(page).getBoundingClientRect().height;

async function type(page: Element, text: string): Promise<void> {
  await click(host(page));
  await userEvent.keyboard(text);
  await settle();
}

describe('shadcn-textarea in a form', () => {
  test('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-textarea name="bio" value="Hello"></shadcn-textarea></form>');

    expect(data(page)).toEqual(['Hello']);
  });

  test('submits what was typed, line breaks included, and Enter does not submit', async () => {
    const page = await mount('<form><shadcn-textarea name="bio"></shadcn-textarea></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);

    await type(page, 'one{Enter}two');

    expect(data(page)).toEqual(['one\ntwo']);
    expect(host(page).value).toBe('one\ntwo');
    expect(submit).not.toHaveBeenCalled();
  });

  test('takes a value set from a script and resets to its value attribute', async () => {
    const page = await mount('<form><shadcn-textarea name="bio" value="Hello"></shadcn-textarea></form>');
    const input = vi.fn();
    host(page).addEventListener('input', input);

    host(page).value = 'Changed';
    expect(data(page)).toEqual(['Changed']);
    expect(input).not.toHaveBeenCalled();

    get<HTMLFormElement>(page, 'form').reset();
    await settle();
    expect(data(page)).toEqual(['Hello']);
    expect(inner(page).value).toBe('Hello');

    host(page).defaultValue = 'Hi';
    expect([host(page).defaultValue, host(page).value]).toEqual(['Hi', 'Hi']);
  });

  test('required and minlength block the form, and show only after the user acts', async () => {
    const page = await mount('<form><shadcn-textarea name="bio" required minlength="3"></shadcn-textarea></form>');
    const form = get<HTMLFormElement>(page, 'form');

    expect(form.checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).hasAttribute('aria-invalid')).toBe(false);

    await type(page, 'ab');
    await press('{Tab}');
    expect(host(page).validity.tooShort).toBe(true);
    expect(inner(page).getAttribute('aria-invalid')).toBe('true');

    await type(page, 'c');
    expect(form.checkValidity()).toBe(true);
    expect(inner(page).hasAttribute('aria-invalid')).toBe(false);
  });

  test('a disabled fieldset disables it and leaves it out', async () => {
    const page = await mount(
      '<form><fieldset disabled><shadcn-textarea name="bio" value="x"></shadcn-textarea></fieldset></form>',
    );

    expect(inner(page).disabled).toBe(true);
    expect(data(page)).toEqual([]);
  });

  test('fires input and change, and the deprecated textarea events', async () => {
    const page = await mount('<shadcn-textarea></shadcn-textarea><button>next</button>');
    const events: string[] = [];
    for (const name of ['input', 'change', 'textarea-change', 'textarea-focus', 'textarea-blur']) {
      host(page).addEventListener(name, (event) =>
        events.push(name === 'textarea-change' ? `${name}:${(event as CustomEvent).detail.value}` : name),
      );
    }

    await type(page, 'a');
    await press('{Tab}');

    // The deprecated event goes out while the native one is still on its way, as input-change does.
    expect(events).toEqual(['textarea-focus', 'textarea-change:a', 'input', 'change', 'textarea-blur']);
  });

  test('offers the selection members of a native textarea', async () => {
    const page = await mount('<shadcn-textarea value="abcdef"></shadcn-textarea>');

    host(page).setSelectionRange(1, 3);
    expect([host(page).selectionStart, host(page).selectionEnd]).toEqual([1, 3]);
    host(page).select();
    expect(host(page).selectionEnd).toBe(6);
  });
});

describe('shadcn-textarea names', () => {
  test('is named by a shadcn-label, which focuses it', async () => {
    const page = await mount('<shadcn-label for="b">Bio</shadcn-label><shadcn-textarea id="b"></shadcn-textarea>');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Bio']);
    await click(get(page, 'shadcn-label'));
    expect(deepActiveElement()).toBe(inner(page));
  });

  test('has no accessibility violations', async () => {
    const page = await mount(`
      <shadcn-label for="a">Bio</shadcn-label><shadcn-textarea id="a" placeholder="About you"></shadcn-textarea>
      <shadcn-textarea aria-label="Off" disabled value="x"></shadcn-textarea>
      <shadcn-textarea aria-label="Wrong" aria-invalid="true" value="x"></shadcn-textarea>
    `);

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-textarea size', () => {
  const grows = CSS.supports('field-sizing', 'content');

  test('stays inside its container, in either direction', async () => {
    const page = await mount(`
      <div style="width: 200px; overflow: hidden"><shadcn-textarea></shadcn-textarea></div>
      <div dir="rtl" style="width: 200px"><shadcn-textarea></shadcn-textarea></div>
    `);
    for (const element of page.querySelectorAll('shadcn-textarea')) {
      const box = part(element, 'textarea').getBoundingClientRect();
      const container = element.parentElement!.getBoundingClientRect();
      expect(box.width).toBeCloseTo(200, 0);
      expect(box.left).toBeCloseTo(container.left, 0);
    }
  });

  test.runIf(grows)('grows with its content and shrinks again', async () => {
    const page = await mount('<shadcn-textarea></shadcn-textarea>');
    const empty = height(page);
    expect(empty).toBeCloseTo(64, 0);

    host(page).value = 'one\ntwo\nthree\nfour\nfive\nsix';
    await settle();
    expect(height(page)).toBeGreaterThan(empty + 40);

    host(page).value = '';
    await settle();
    expect(height(page)).toBeCloseTo(empty, 0);
  });

  test('rows sets the height it starts at', async () => {
    const page = await mount('<shadcn-textarea rows="6"></shadcn-textarea>');
    const line = parseFloat(getComputedStyle(inner(page)).lineHeight);

    expect(height(page)).toBeCloseTo(line * 6 + 18, 0);
  });

  test('the page can change the minimum height', async () => {
    const page = await mount('<shadcn-textarea style="--textarea-min-height: 200px"></shadcn-textarea>');

    expect(height(page)).toBeCloseTo(200, 0);
  });

  test('with rows, the taller of the two counts', async () => {
    const page = await mount('<shadcn-textarea rows="2" style="--textarea-min-height: 200px"></shadcn-textarea>');
    expect(height(page)).toBeCloseTo(200, 0);

    get<Textarea>(page, 'shadcn-textarea').rows = 20;
    await settle();
    expect(height(page)).toBeGreaterThan(300);
  });

  test('fills a flex row, whatever is typed in it', async () => {
    const page = await mount(
      '<div style="display: flex; width: 400px"><shadcn-textarea></shadcn-textarea><button style="flex: none; width: 100px">Send</button></div>',
    );
    expect(get(page, 'shadcn-textarea').getBoundingClientRect().width).toBeCloseTo(300, 0);
  });
});
