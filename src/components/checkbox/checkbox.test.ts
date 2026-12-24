import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  elementAt,
  get,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { Checkbox } from './checkbox.js';

const host = (page: Element, selector = 'shadcn-checkbox') => get<Checkbox>(page, selector);
const box = (page: Element, selector?: string) => part(host(page, selector), 'checkbox');
const form = (page: Element) => get<HTMLFormElement>(page, 'form');
const data = (page: Element) => [...new FormData(form(page))];

function heard(target: EventTarget, names = ['click', 'input', 'change']) {
  const events: string[] = [];
  for (const name of names) target.addEventListener(name, () => events.push(name));
  return events;
}

/** Clicks the viewport point, as a pointer would: whatever is topmost there gets it. */
async function clickAt(x: number, y: number) {
  const target = elementAt(x, y)!;
  const rect = target.getBoundingClientRect();
  await userEvent.click(target, { position: { x: x - rect.x, y: y - rect.y } });
  await settle();
}

describe('shadcn-checkbox in a form', () => {
  test('a checked box is part of the form data', async () => {
    const page = await mount('<form><shadcn-checkbox name="terms" value="accepted" checked></shadcn-checkbox></form>');

    expect(new FormData(form(page)).getAll('terms')).toEqual(['accepted']);
  });

  test('is submitted as "on" without a value, and not at all while unchecked', async () => {
    const page = await mount(
      '<form><shadcn-checkbox name="a" checked></shadcn-checkbox><shadcn-checkbox name="b"></shadcn-checkbox></form>',
    );

    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('a reset goes back to the checked attribute', async () => {
    const page = await mount(
      '<form><shadcn-checkbox name="a" checked></shadcn-checkbox><shadcn-checkbox name="b"></shadcn-checkbox></form>',
    );
    await click(box(page, '[name="a"]'));
    await click(box(page, '[name="b"]'));
    expect(data(page)).toEqual([['b', 'on']]);

    form(page).reset();
    await settle();

    expect(data(page)).toEqual([['a', 'on']]);
    expect(host(page, '[name="b"]').checked).toBe(false);
  });

  test('like a native box, the attribute stops mattering once it was changed, until a reset', async () => {
    const page = await mount('<form><shadcn-checkbox name="a"></shadcn-checkbox></form>');
    const checkbox = host(page);

    checkbox.setAttribute('checked', '');
    expect(checkbox.checked).toBe(true);

    await click(box(page));
    checkbox.removeAttribute('checked');
    checkbox.setAttribute('checked', '');
    expect(checkbox.checked).toBe(false);

    form(page).reset();
    expect(checkbox.checked).toBe(true);
  });

  test('takes back the state the browser saved', async () => {
    const page = await mount('<form><shadcn-checkbox name="a"></shadcn-checkbox></form>');

    (host(page) as Checkbox & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('checked');

    expect(host(page).checked).toBe(true);
    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('when required it blocks the form, and turns invalid once the user tries', async () => {
    const page = await mount('<form><shadcn-checkbox name="a" required></shadcn-checkbox><button>Save</button></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);

    expect(host(page).checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).validationMessage).not.toBe('');
    expect(host(page).hasAttribute('aria-invalid')).toBe(false);

    box(page).focus();
    await press('{Enter}');

    expect(submit).not.toHaveBeenCalled();
    expect(box(page).getAttribute('aria-invalid')).toBe('true');

    await click(box(page));
    expect(form(page).checkValidity()).toBe(true);
    expect(box(page).hasAttribute('aria-invalid')).toBe(false);
  });

  test('Enter submits the form and leaves the box as it is, as on a native one', async () => {
    const page = await mount('<form><shadcn-checkbox name="a"></shadcn-checkbox><button>Save</button></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);

    box(page).focus();
    await press('{Enter}');

    expect(submit).toHaveBeenCalledOnce();
    expect(host(page).checked).toBe(false);
  });

  test('a disabled fieldset disables it and leaves it out of the form', async () => {
    const page = await mount(
      '<form><fieldset disabled><shadcn-checkbox name="a" checked>Updates</shadcn-checkbox></fieldset></form>',
    );
    const events = heard(host(page));

    host(page).click();
    await settle();

    expect(events).toEqual([]);
    expect(host(page).checked).toBe(true);
    expect(data(page)).toEqual([]);
    expect((await accessibleNodes(page)).find((node) => node.role === 'checkbox')?.disabled).toBe(true);
  });
});

describe('shadcn-checkbox names', () => {
  const named = async (markup: string) => accessibleNames(await mount(markup), 'checkbox');

  test('the text inside it is its name', async () => {
    expect(await named('<shadcn-checkbox>Accept the terms</shadcn-checkbox>')).toEqual(['Accept the terms']);
  });

  test('a shadcn-label pointing at it names it', async () => {
    expect(
      await named(
        '<shadcn-checkbox id="terms"></shadcn-checkbox><shadcn-label for="terms">Accept the terms</shadcn-label>',
      ),
    ).toEqual(['Accept the terms']);
  });

  test.each([
    ['a native label pointing at it', '<label for="t">Terms</label><shadcn-checkbox id="t"></shadcn-checkbox>'],
    ['a wrapping label', '<label><shadcn-checkbox></shadcn-checkbox> Terms</label>'],
    ['aria-label', '<shadcn-checkbox aria-label="Terms"></shadcn-checkbox>'],
    ['aria-labelledby', '<span id="n">Terms</span><shadcn-checkbox aria-labelledby="n"></shadcn-checkbox>'],
    ['aria-label over its own text', '<shadcn-checkbox aria-label="Terms">Yes</shadcn-checkbox>'],
  ])('%s names it', async (_, markup) => {
    expect(await named(markup)).toEqual(['Terms']);
  });

  test('text added later names it', async () => {
    const page = await mount('<shadcn-checkbox></shadcn-checkbox>');
    const narrow = host(page).getBoundingClientRect().width;

    host(page).append('Later');
    await settle();

    expect(await accessibleNames(page, 'checkbox')).toEqual(['Later']);
    expect(host(page).getBoundingClientRect().width).toBeGreaterThan(narrow);
  });
});

describe('shadcn-checkbox presses and keys', () => {
  test.each([
    ['the box', '<shadcn-checkbox></shadcn-checkbox>', null],
    ['its text', '<shadcn-checkbox><span>Terms</span></shadcn-checkbox>', 'span'],
    ['a native label', '<label for="c">Terms</label><shadcn-checkbox id="c"></shadcn-checkbox>', 'label'],
    ['a wrapping label', '<label><span>Terms</span><shadcn-checkbox></shadcn-checkbox></label>', 'span'],
    ['its text inside a label', '<label><shadcn-checkbox><b>Terms</b></shadcn-checkbox></label>', 'b'],
    ['a shadcn-label', '<shadcn-label for="c">Terms</shadcn-label><shadcn-checkbox id="c"></shadcn-checkbox>', 'shadcn-label'],
  ])('one click on %s toggles it once', async (_, markup, target) => {
    const page = await mount(markup);
    const events = heard(host(page));

    await click(target ? get(page, target) : box(page));

    expect(host(page).checked).toBe(true);
    expect(events).toEqual(['click', 'input', 'change']);
    expect(deepActiveElement()).toBe(box(page));
  });

  test('a click on text that is not in an element toggles it', async () => {
    const page = await mount('<shadcn-checkbox>Accept the terms</shadcn-checkbox>');
    const events = heard(host(page));

    await click(part(host(page), 'label'));

    expect(host(page).checked).toBe(true);
    expect(events).toEqual(['click', 'input', 'change']);
  });

  test('a link in its text keeps its own click', async () => {
    const page = await mount('<shadcn-checkbox>I accept the <a href="#terms">terms</a></shadcn-checkbox>');

    await click(get(page, 'a'));

    expect(host(page).checked).toBe(false);
    expect(location.hash).toBe('#terms');
    history.replaceState(null, '', location.pathname + location.search);
  });

  test('Space toggles it and fires input and change, heard outside', async () => {
    const page = await mount('<shadcn-checkbox></shadcn-checkbox>');
    const events = heard(page, ['input', 'change']);

    box(page).focus();
    await press(' ');

    expect(host(page).checked).toBe(true);
    expect(events).toEqual(['input', 'change']);
  });

  test('checkbox-change still fires, with the state and value', async () => {
    const page = await mount('<shadcn-checkbox value="yes"></shadcn-checkbox>');
    const details: unknown[] = [];
    page.addEventListener('checkbox-change', (event) => details.push((event as CustomEvent).detail));

    await click(box(page));

    expect(details).toEqual([{ checked: true, value: 'yes' }]);
  });

  test('a script setting checked fires nothing', async () => {
    const page = await mount('<shadcn-checkbox></shadcn-checkbox>');
    const events = heard(page, ['input', 'change', 'checkbox-change']);

    host(page).checked = true;
    await settle();

    expect(events).toEqual([]);
  });

  test('preventDefault on the click undoes it', async () => {
    const page = await mount('<shadcn-checkbox></shadcn-checkbox>');
    host(page).addEventListener('click', (event) => event.preventDefault());

    await click(box(page));

    expect(host(page).checked).toBe(false);
  });
});

describe('shadcn-checkbox indeterminate', () => {
  test('is announced as mixed and a click makes it checked', async () => {
    const page = await mount('<shadcn-checkbox indeterminate aria-label="All"></shadcn-checkbox>');
    const state = async () => (await accessibleNodes(page)).find((node) => node.role === 'checkbox')?.checked;

    expect(String(await state())).toBe('mixed');

    await click(box(page));

    expect(host(page).indeterminate).toBe(false);
    expect(host(page).checked).toBe(true);
    expect(String(await state())).toBe('true');
  });

  test('is submitted only if it is also checked', async () => {
    const page = await mount('<form><shadcn-checkbox name="a" indeterminate></shadcn-checkbox></form>');

    expect(data(page)).toEqual([]);
  });
});

describe('shadcn-checkbox hit area', () => {
  test('is larger than the box', async () => {
    const page = await mount('<div style="padding: 40px"><shadcn-checkbox></shadcn-checkbox></div>');
    const rect = box(page).getBoundingClientRect();
    expect(rect.width).toBe(16);

    await clickAt(rect.x - 6, rect.y + rect.height / 2);
    expect(host(page).checked).toBe(true);
    await clickAt(rect.x + rect.width / 2, rect.bottom + 6);
    expect(host(page).checked).toBe(false);
  });

  test.each([0, 4, 8])('does not cover a box %i px away', async (gap) => {
    const page = await mount(
      `<div style="display: flex; gap: ${gap}px; padding: 40px">
        <shadcn-checkbox id="a"></shadcn-checkbox><shadcn-checkbox id="b"></shadcn-checkbox>
      </div>`,
    );
    const a = box(page, '#a').getBoundingClientRect();
    const b = box(page, '#b').getBoundingClientRect();

    expect(elementAt(a.right - 2, a.y + 8)).toBe(box(page, '#a'));
    expect(elementAt(b.x + 2, b.y + 8)).toBe(box(page, '#b'));
  });

  test('does not cover a button beside it at the usual gap', async () => {
    const page = await mount(
      `<div style="display: flex; gap: 8px; padding: 40px">
        <button type="button">Before</button><shadcn-checkbox></shadcn-checkbox><button type="button">After</button>
      </div>`,
    );
    for (const button of page.querySelectorAll('button')) {
      const rect = button.getBoundingClientRect();
      for (const x of [rect.x + 1, rect.right - 1]) {
        expect(elementAt(x, rect.y + rect.height / 2)).toBe(button);
      }
    }
  });
});

describe('shadcn-checkbox looks', () => {
  test('axe finds nothing in light or dark, in any state', async () => {
    const page = await mount(`
      <shadcn-checkbox>Off</shadcn-checkbox>
      <shadcn-checkbox checked>On</shadcn-checkbox>
      <shadcn-checkbox indeterminate>Some</shadcn-checkbox>
      <shadcn-checkbox disabled>Disabled</shadcn-checkbox>
      <shadcn-checkbox aria-invalid="true">Wrong</shadcn-checkbox>`);

    expect(await axeViolations(page)).toEqual([]);
  });

  test('right to left, the box is on the right of its text', async () => {
    const page = await mount('<div dir="rtl"><shadcn-checkbox><span>Terms</span></shadcn-checkbox></div>');

    expect(box(page).getBoundingClientRect().x).toBeGreaterThan(get(page, 'span').getBoundingClientRect().x);
  });
});
