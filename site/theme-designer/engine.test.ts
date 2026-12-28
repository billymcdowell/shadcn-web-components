import { afterEach, describe, expect, test } from 'vitest';
import '../../src/components/button/index.js';
import { get, mount, part } from '../../test/helpers.js';
import { parseColor, resolveTheme, themeCss, toHex, toOklch } from '../../cli/lib/theme/index.mjs';

/** What the browser itself makes of a color, as 8-bit sRGB. */
function paint(color: string): [number, number, number] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// A small seeded generator, so a failure can be repeated.
function* randoms(seed: number) {
  let a = seed;
  while (true) {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    yield ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

describe('colors agree with the browser', () => {
  test('a few hundred random colors in oklch, hsl and rgb', () => {
    const next = randoms(5);
    const n = () => next.next().value as number;
    let compared = 0;
    for (let i = 0; i < 400; i++) {
      const l = 0.15 + n() * 0.8;
      const h = n() * 360;
      // Keep chroma inside the screen's range, where the browser does not have to choose how to fit it.
      const c = Math.min(n() * 0.3, 0.05 + 0.1 * Math.min(l, 1 - l) * 2);
      const color = i % 3 === 0 ? `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})` : i % 3 === 1 ? `hsl(${Math.floor(h)} ${Math.floor(n() * 100)}% ${Math.floor(n() * 100)}%)` : `rgb(${Math.floor(n() * 256)} ${Math.floor(n() * 256)} ${Math.floor(n() * 256)})`;
      const mine = rgb(toHex(color));
      const theirs = paint(color);
      // Out-of-gamut oklch is a matter of taste, not of arithmetic.
      if (color.startsWith('oklch') && parseColor(toHex(color))!.c < c - 0.002) continue;
      compared++;
      mine.forEach((channel, index) => expect(Math.abs(channel - theirs[index]), `${color} gave ${toHex(color)}, the browser ${theirs}`).toBeLessThanOrEqual(1));
    }
    expect(compared).toBeGreaterThan(300);
  });

  test('the colors of the default theme, in the form the page reads them', () => {
    const { light, dark } = resolveTheme({});
    for (const value of [...Object.values(light), ...Object.values(dark)].filter((v) => v.startsWith('oklch') && !v.includes('/'))) {
      // The reds of the theme are outside the screen's range; how a browser fits them is its own choice.
      if (parseColor(toHex(value))!.c < parseColor(value)!.c - 0.002) continue;
      const theirs = paint(value);
      const mine = rgb(toHex(value));
      mine.forEach((channel, index) => expect(Math.abs(channel - theirs[index]), value).toBeLessThanOrEqual(1));
      expect(parseColor(toOklch(toHex(value)))).not.toBeNull();
    }
  });
});

describe('a component takes the theme CSS', () => {
  let style: HTMLStyleElement | undefined;
  const apply = (design: Parameters<typeof themeCss>[0]) => {
    style = document.createElement('style');
    style.textContent = themeCss(design);
    document.head.append(style);
  };
  afterEach(() => style?.remove());

  const buttonStyle = async (attributes = '') => {
    const page = await mount(`<div ${attributes}><shadcn-button>Save</shadcn-button></div>`);
    return getComputedStyle(part(get(page, 'shadcn-button'), 'button'));
  };

  test('radius and the primary color', async () => {
    apply({ radius: 0.25, brand: { light: '#0057ff' } } as Parameters<typeof themeCss>[0]);

    const button = await buttonStyle();

    expect(button.backgroundColor).toBe('rgb(0, 87, 255)');
    expect(button.borderRadius).toBe('4px');
  });

  test('dark mode, with the dark twin of the brand color', async () => {
    apply({ brand: { light: '#0a0a0a' } } as Parameters<typeof themeCss>[0]);
    const light = (await buttonStyle()).backgroundColor;

    const dark = (await buttonStyle('data-theme="dark"')).backgroundColor;

    expect(paint(light)).toEqual([10, 10, 10]);
    expect(paint(dark)).toEqual(rgb(toHex(resolveTheme({ brand: { light: '#0a0a0a' } }).dark.primary)));
    expect(paint(dark)).not.toEqual(paint(light));
  });

  test('spacing changes the height of a button', async () => {
    apply({ spacing: 'compact' } as Parameters<typeof themeCss>[0]);

    expect((await buttonStyle()).height).toBe('28px');
  });
});
