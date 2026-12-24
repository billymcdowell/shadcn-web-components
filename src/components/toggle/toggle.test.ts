import { describe, expect, test } from 'vitest';
import {
  accessibleNodes,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../label/index.js';
import './index.js';
import type { Toggle } from './toggle.js';

const host = (page: Element) => get<Toggle>(page, 'shadcn-toggle');
const button = (page: Element) => part(host(page), 'toggle');
const node = async (page: Element) => (await accessibleNodes(page)).find((each) => each.role === 'button')!;

function heard(page: Element) {
  const events: [string, unknown][] = [];
  for (const name of ['toggle-pressed-change', 'toggle-change']) {
    page.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe('shadcn-toggle', () => {
  test('is a button that says whether it is pressed', async () => {
    const page = await mount('<shadcn-toggle aria-label="Bold">B</shadcn-toggle>');
    expect([(await node(page)).name, String((await node(page)).pressed ?? false)]).toEqual(['Bold', 'false']);

    await click(button(page));

    expect(host(page).pressed).toBe(true);
    expect(String((await node(page)).pressed)).toBe('true');
  });

  test('is named by its text or a label', async () => {
    const page = await mount('<shadcn-toggle>Italic</shadcn-toggle>');
    expect((await node(page)).name).toBe('Italic');

    const labelled = await mount('<shadcn-label for="t">Pin</shadcn-label><shadcn-toggle id="t"></shadcn-toggle>');
    expect((await node(labelled)).name).toBe('Pin');
  });

  test('Space and Enter press it', async () => {
    const page = await mount('<shadcn-toggle>B</shadcn-toggle>');
    button(page).focus();

    await press(' ');
    expect(host(page).pressed).toBe(true);
    await press('{Enter}');
    expect(host(page).pressed).toBe(false);
  });

  test('a user press fires toggle-pressed-change first and toggle-change after', async () => {
    const page = await mount('<shadcn-toggle value="bold">B</shadcn-toggle>');
    const events = heard(page);
    const during: boolean[] = [];
    page.addEventListener('toggle-pressed-change', () => during.push(host(page).pressed));

    await click(button(page));

    expect(during).toEqual([false]);
    expect(events).toEqual([
      ['toggle-pressed-change', { pressed: true }],
      ['toggle-change', { pressed: true, value: 'bold' }],
    ]);
  });

  test('preventDefault on toggle-pressed-change keeps it as it was', async () => {
    const page = await mount('<shadcn-toggle>B</shadcn-toggle>');
    const events = heard(page);
    page.addEventListener('toggle-pressed-change', (event) => event.preventDefault());

    await click(button(page));

    expect(host(page).pressed).toBe(false);
    expect(events.map(([name]) => name)).toEqual(['toggle-pressed-change']);
  });

  test('a script setting pressed fires nothing', async () => {
    const page = await mount('<shadcn-toggle>B</shadcn-toggle>');
    const events = heard(page);

    host(page).pressed = true;
    await settle();

    expect(String((await node(page)).pressed)).toBe('true');
    expect(events).toEqual([]);
  });

  test.each([
    ['disabled', '<shadcn-toggle disabled>B</shadcn-toggle>'],
    ['in a disabled fieldset', '<fieldset disabled><shadcn-toggle>B</shadcn-toggle></fieldset>'],
  ])('does nothing while %s', async (_, markup) => {
    const page = await mount(markup);
    const events = heard(page);

    host(page).click();
    await settle();

    expect(events).toEqual([]);
    expect((await node(page)).disabled).toBe(true);
  });

  test('is not submitted and does not submit', async () => {
    const page = await mount('<form><shadcn-toggle name="a" value="b" pressed>B</shadcn-toggle></form>');
    const form = get<HTMLFormElement>(page, 'form');
    let submitted = false;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submitted = true;
    });

    await click(button(page));

    expect(submitted).toBe(false);
    expect([...new FormData(form)]).toEqual([]);
  });

  test.each([
    ['default', 32, 16],
    ['sm', 28, 14],
    ['lg', 36, 16],
  ])('the %s size is %i px with a %i px icon', async (size, height, icon) => {
    const page = await mount(`<shadcn-toggle size="${size}" aria-label="B"><svg viewBox="0 0 24 24"></svg></shadcn-toggle>`);
    const rect = button(page).getBoundingClientRect();

    expect(rect.height).toBe(height);
    expect(rect.width).toBeGreaterThanOrEqual(height);
    expect(get(page, 'svg').getBoundingClientRect().width).toBe(icon);
  });

  test('the outline variant has a border', async () => {
    const page = await mount('<shadcn-toggle variant="outline">B</shadcn-toggle><shadcn-toggle>I</shadcn-toggle>');
    const [outline, plain] = [...page.querySelectorAll('shadcn-toggle')].map(
      (each) => getComputedStyle(part(each, 'toggle')).borderTopColor,
    );

    expect(plain).toMatch(/transparent|, 0\)|\/ 0\)/);
    expect(outline).not.toBe(plain);
  });

  test('axe finds nothing in light or dark', async () => {
    const page = await mount(`
      <shadcn-toggle>Off</shadcn-toggle><shadcn-toggle pressed>On</shadcn-toggle>
      <shadcn-toggle variant="outline" pressed>Outline</shadcn-toggle><shadcn-toggle disabled>No</shadcn-toggle>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
