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
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { Switch } from './switch.js';

const host = (page: Element, selector = 'shadcn-switch') => get<Switch>(page, selector);
const track = (page: Element, selector?: string) => part(host(page, selector), 'switch');
const thumb = (page: Element, selector?: string) => part(host(page, selector), 'thumb');
const form = (page: Element) => get<HTMLFormElement>(page, 'form');
const data = (page: Element) => [...new FormData(form(page))];

function heard(target: EventTarget, names = ['click', 'input', 'change']) {
  const events: string[] = [];
  for (const name of names) target.addEventListener(name, () => events.push(name));
  return events;
}

/** The box of the thumb and of the track once the thumb has stopped. */
function places(page: Element, selector?: string) {
  for (const animation of thumb(page, selector).getAnimations()) animation.finish();
  return { thumb: thumb(page, selector).getBoundingClientRect(), track: track(page, selector).getBoundingClientRect() };
}

describe('shadcn-switch in a form', () => {
  test('a checked switch is part of the form data', async () => {
    const page = await mount('<form><shadcn-switch name="wifi" value="yes" checked></shadcn-switch></form>');

    expect(new FormData(form(page)).getAll('wifi')).toEqual(['yes']);
  });

  test('is submitted as "on" without a value, and not at all while off', async () => {
    const page = await mount(
      '<form><shadcn-switch name="a" checked></shadcn-switch><shadcn-switch name="b"></shadcn-switch></form>',
    );

    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('a reset goes back to the checked attribute, and the browser can restore it', async () => {
    const page = await mount('<form><shadcn-switch name="a"></shadcn-switch></form>');
    await click(track(page));

    form(page).reset();
    await settle();
    expect(data(page)).toEqual([]);

    (host(page) as Switch & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('checked');
    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('required blocks the form until it is on', async () => {
    const page = await mount('<form><shadcn-switch name="a" required></shadcn-switch><button>Save</button></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);

    await click(get(page, 'button'));
    expect(submit).not.toHaveBeenCalled();
    expect(track(page).getAttribute('aria-invalid')).toBe('true');

    await click(track(page));
    await click(get(page, 'button'));
    expect(submit).toHaveBeenCalledOnce();
  });

  test('a disabled fieldset disables it', async () => {
    const page = await mount('<form><fieldset disabled><shadcn-switch name="a" checked></shadcn-switch></fieldset></form>');
    const events = heard(host(page));

    host(page).click();
    await settle();

    expect(events).toEqual([]);
    expect(data(page)).toEqual([]);
    expect((await accessibleNodes(page)).find((node) => node.role === 'switch')?.disabled).toBe(true);
  });
});

describe('shadcn-switch names and presses', () => {
  test.each([
    ['its text', '<shadcn-switch>Notifications</shadcn-switch>'],
    ['a shadcn-label', '<shadcn-switch id="s"></shadcn-switch><shadcn-label for="s">Notifications</shadcn-label>'],
    ['a native label', '<label for="s">Notifications</label><shadcn-switch id="s"></shadcn-switch>'],
    ['a wrapping label', '<label><shadcn-switch></shadcn-switch> Notifications</label>'],
    ['aria-label', '<shadcn-switch aria-label="Notifications"></shadcn-switch>'],
  ])('%s names it', async (_, markup) => {
    expect(await accessibleNames(await mount(markup), 'switch')).toEqual(['Notifications']);
  });

  test('is a switch that says whether it is on', async () => {
    const page = await mount('<shadcn-switch aria-label="Wi-Fi"></shadcn-switch>');
    const state = async () => (await accessibleNodes(page)).find((node) => node.role === 'switch')?.checked;

    // Firefox and WebKit leave a false state out.
    expect(String((await state()) ?? false)).toBe('false');
    await click(track(page));
    expect(String(await state())).toBe('true');
  });

  test.each([
    ['the switch', '<shadcn-switch></shadcn-switch>', null],
    ['its text', '<shadcn-switch><span>Wi-Fi</span></shadcn-switch>', 'span'],
    ['a native label', '<label for="s">Wi-Fi</label><shadcn-switch id="s"></shadcn-switch>', 'label'],
    ['a shadcn-label', '<shadcn-label for="s">Wi-Fi</shadcn-label><shadcn-switch id="s"></shadcn-switch>', 'shadcn-label'],
  ])('one click on %s toggles it once', async (_, markup, target) => {
    const page = await mount(markup);
    const events = heard(host(page));

    await click(target ? get(page, target) : track(page));

    expect(host(page).checked).toBe(true);
    expect(events).toEqual(['click', 'input', 'change']);
    expect(deepActiveElement()).toBe(track(page));
  });

  test('Space and Enter toggle it', async () => {
    const page = await mount('<shadcn-switch aria-label="Wi-Fi"></shadcn-switch>');
    const events = heard(page, ['input', 'change']);

    track(page).focus();
    await press(' ');
    expect(host(page).checked).toBe(true);
    await press('{Enter}');
    expect(host(page).checked).toBe(false);
    expect(events).toEqual(['input', 'change', 'input', 'change']);
  });

  test('Enter toggles it in a form too, and does not submit', async () => {
    const page = await mount('<form><shadcn-switch name="a"></shadcn-switch><button>Save</button></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    form(page).addEventListener('submit', submit);

    track(page).focus();
    await press('{Enter}');

    expect(host(page).checked).toBe(true);
    expect(submit).not.toHaveBeenCalled();
  });

  test('switch-change still fires for the user, not for a script', async () => {
    const page = await mount('<shadcn-switch value="yes"></shadcn-switch>');
    const details: unknown[] = [];
    page.addEventListener('switch-change', (event) => details.push((event as CustomEvent).detail));

    host(page).checked = true;
    await settle();
    await click(track(page));

    expect(details).toEqual([{ checked: false, value: 'yes' }]);
  });

  test('the hit area reaches past the track and not over a button beside it', async () => {
    const page = await mount(
      `<div style="display: flex; gap: 8px; padding: 40px">
        <button type="button">Before</button><shadcn-switch></shadcn-switch><button type="button">After</button>
      </div>`,
    );
    const rect = track(page).getBoundingClientRect();

    expect(elementAt(rect.x + rect.width / 2, rect.bottom + 6)?.getRootNode()).toBe(host(page).shadowRoot);
    const [before, after] = page.querySelectorAll('button');
    expect(elementAt(before.getBoundingClientRect().right - 1, rect.y + 8)).toBe(before);
    expect(elementAt(after.getBoundingClientRect().x + 1, rect.y + 8)).toBe(after);
  });
});

describe('shadcn-switch looks', () => {
  test.each([
    ['default', '', 32, 18.4, 16],
    ['sm', 'size="sm"', 24, 14, 12],
  ])('the %s size has a thumb that stays inside its track', async (_, attribute, width, height, knob) => {
    const page = await mount(`<shadcn-switch ${attribute}></shadcn-switch>`);
    const off = places(page);
    expect(off.track.width).toBeCloseTo(width, 0);
    expect(off.track.height).toBeCloseTo(height, 0);
    expect(off.thumb.width).toBeCloseTo(knob, 0);
    expect(off.thumb.x - off.track.x).toBeCloseTo(1, 0);

    host(page).checked = true;
    await settle();
    const on = places(page);
    expect(on.track.right - on.thumb.right).toBeCloseTo(1, 0);
  });

  test('right to left, off is on the right and on is on the left', async () => {
    const page = await mount('<div dir="rtl"><shadcn-switch></shadcn-switch></div>');
    const off = places(page);
    expect(off.track.right - off.thumb.right).toBeCloseTo(1, 0);

    host(page).checked = true;
    await settle();
    const on = places(page);
    expect(on.thumb.x - on.track.x).toBeCloseTo(1, 0);
  });

  test('axe finds nothing in light or dark, in any state', async () => {
    const page = await mount(`
      <shadcn-switch>Off</shadcn-switch>
      <shadcn-switch checked>On</shadcn-switch>
      <shadcn-switch size="sm">Small</shadcn-switch>
      <shadcn-switch disabled>Disabled</shadcn-switch>
      <shadcn-switch aria-invalid="true">Wrong</shadcn-switch>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
