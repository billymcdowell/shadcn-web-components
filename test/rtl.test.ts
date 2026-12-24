import { describe, expect, test } from 'vitest';
import '../src/components/breadcrumb/index.js';
import '../src/components/button-group/index.js';
import '../src/components/button/index.js';
import '../src/components/native-select/index.js';
import '../src/components/pagination/index.js';
import '../src/components/progress/index.js';
import '../src/components/switch/index.js';
import '../src/components/toggle-group/index.js';
import '../src/components/toggle/index.js';
import { get, mount, part } from './helpers.js';

const rtl = (markup: string) => mount(`<div dir="rtl" style="width: 400px">${markup}</div>`);

const centre = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.x + box.width / 2;
};

/** The top left, top right radius of each component's inner control. */
const corners = (page: Element, host: string, name: string) =>
  [...page.querySelectorAll(host)].map((element) => {
    const style = getComputedStyle(part(element, name));
    return [style.borderTopLeftRadius, style.borderTopRightRadius];
  });

const mirrored = (element: Element) => new DOMMatrix(getComputedStyle(element).transform).a < 0;

describe('right to left', () => {
  test('a switch that is off has its thumb on the right, and on has it on the left', async () => {
    const page = await rtl('<shadcn-switch></shadcn-switch><shadcn-switch checked></shadcn-switch>');
    const sides = [...page.querySelectorAll('shadcn-switch')].map((element) => {
      const track = get(element.shadowRoot!, '.switch');
      const thumb = get(element.shadowRoot!, '.switch__thumb');
      for (const animation of thumb.getAnimations()) animation.finish();
      expect(Math.abs(centre(thumb) - centre(track))).toBeLessThan(track.getBoundingClientRect().width / 2);
      return Math.sign(centre(thumb) - centre(track));
    });

    expect(sides).toEqual([1, -1]);
  });

  test('progress fills from the right', async () => {
    const page = await rtl('<shadcn-progress value="25"></shadcn-progress>');
    const host = get(page, 'shadcn-progress');
    const indicator = part(host, 'indicator');
    for (const animation of indicator.getAnimations()) animation.finish();

    const track = part(host, 'track').getBoundingClientRect();
    const filled = indicator.getBoundingClientRect();

    expect(filled.right - track.right).toBeCloseTo(track.width * 0.75, 0);
  });

  test('a button group rounds its outer corners', async () => {
    const page = await rtl(`
      <shadcn-button-group>
        <shadcn-button>One</shadcn-button><shadcn-button>Two</shadcn-button><shadcn-button>Three</shadcn-button>
      </shadcn-button-group>
      <shadcn-button-group><shadcn-button>Alone</shadcn-button></shadcn-button-group>`);

    expect(corners(page, 'shadcn-button', 'button')).toEqual([
      ['0px', '10px'],
      ['0px', '0px'],
      ['10px', '0px'],
      ['10px', '10px'],
    ]);
  });

  test('a toggle group rounds its outer corners', async () => {
    const page = await rtl(`
      <shadcn-toggle-group spacing="0">
        <shadcn-toggle>One</shadcn-toggle><shadcn-toggle>Two</shadcn-toggle>
      </shadcn-toggle-group>`);

    expect(corners(page, 'shadcn-toggle', 'toggle')).toEqual([
      ['0px', '10px'],
      ['10px', '0px'],
    ]);
  });

  test('a native select has its arrow on the left', async () => {
    const page = await rtl('<shadcn-native-select><option>One</option></shadcn-native-select>');
    const root = get(page, 'shadcn-native-select').shadowRoot!;

    expect(centre(get(root, '[part~="icon"]'))).toBeLessThan(centre(get(root, 'select')));
  });

  test('pagination arrows point the other way', async () => {
    const markup = '<shadcn-pagination-previous></shadcn-pagination-previous>';
    const page = await rtl(markup);
    const leftToRight = await mount(markup);
    const arrow = (root: Element) => get(get(root, 'shadcn-pagination-previous').shadowRoot!, 'svg');

    expect(mirrored(arrow(page))).toBe(true);
    expect(getComputedStyle(arrow(leftToRight)).transform).toBe('none');
  });

  test('breadcrumb separators point the other way', async () => {
    const page = await rtl('<shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>');

    expect(mirrored(get(get(page, 'shadcn-breadcrumb-separator').shadowRoot!, 'svg'))).toBe(true);
  });
});
