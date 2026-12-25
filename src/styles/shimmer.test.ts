import { afterEach, describe, expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount } from '../../test/helpers.js';
import { noScrollbar } from './no-scrollbar.js';
import { paint } from '../../test/paint.js';
import { shimmer } from './shimmer.js';

const styles = `<style>${shimmer.cssText}
  .sample { display: inline-block; font: 600 24px/32px monospace; padding: 0 4px; color: var(--foreground) }
</style>`;

const sample = (classes = '', attributes = '') =>
  `${styles}<div ${attributes}><p class="shimmer sample ${classes}" style="--shimmer-duration: 100s">Generating response</p></div>`;

const look = (element: Element) => {
  const style = getComputedStyle(element);
  return {
    name: style.animationName,
    direction: style.animationDirection,
    count: style.animationIterationCount,
    fill: style.getPropertyValue('-webkit-text-fill-color'),
    color: style.color,
    image: style.backgroundImage,
  };
};

/** Holds the sweep at a fraction of its way. */
function hold(element: Element, fraction: number): void {
  for (const animation of element.getAnimations()) {
    animation.pause();
    animation.currentTime = fraction * 100_000;
  }
}

const forced = (value: 'active' | null) =>
  commands.emulateMedia({ forcedColors: value, colorScheme: value && 'dark' } as Parameters<
    typeof commands.emulateMedia
  >[0]);

afterEach(() => forced(null));

describe('shimmer', () => {
  test('paints the text with a moving highlight', async () => {
    const page = await mount(sample());
    const text = get(page, '.sample');

    expect(look(text).name).toBe('shadcn-shimmer');
    expect(look(text).fill).toBe('rgba(0, 0, 0, 0)');

    hold(text, 0);
    const start = await paint(text);
    expect(start.marked()).toBeGreaterThan(200);

    hold(text, 0.5);
    const middle = await paint(text);
    expect(middle.marked()).toBeGreaterThan(50);
    expect(middle.data).not.toBe(start.data);
  });

  test('works in a shadow root, in the colour of the text', async () => {
    const page = await mount('<div id="host"></div>');
    const root = get(page, '#host').attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [shimmer.styleSheet!];
    root.innerHTML = '<span class="shimmer" style="display: inline-block; font-size: 24px">Generating response</span>';
    const text = root.querySelector('span')!;

    expect(look(text).name).toBe('shadcn-shimmer');
    expect(look(text).image).toContain('linear-gradient');
    hold(text, 0);
    await vi.waitFor(async () => expect((await paint(text)).marked()).toBeGreaterThan(100));
  });

  test('paints the text of the elements inside it', async () => {
    const page = await mount('<p class="sample" id="box"><span id="host"></span></p>' + styles);
    const box = get(page, '#box');
    const root = get(page, '#host').attachShadow({ mode: 'open' });
    root.innerHTML = '<em><slot></slot></em>';
    get(page, '#host').textContent = 'Generating response';
    box.classList.add('shimmer');

    hold(box, 0);
    await vi.waitFor(async () => expect((await paint(box)).marked()).toBeGreaterThan(100));
  });

  test.each([
    ['', 'dir="ltr"', 'normal'],
    ['', 'dir="rtl"', 'reverse'],
    ['shimmer-reverse', 'dir="ltr"', 'reverse'],
    ['shimmer-reverse', 'dir="rtl"', 'normal'],
  ])('"%s" %s sweeps %s', async (classes, attributes, direction) => {
    const page = await mount(sample(classes, attributes));
    expect(look(get(page, '.sample')).direction).toBe(direction);
  });

  test('shimmer-once sweeps once and shimmer-none not at all', async () => {
    const page = await mount(sample('shimmer-once'));
    expect(look(get(page, '.sample')).count).toBe('1');

    const off = await mount(sample('shimmer-none'));
    const text = off.querySelector('.sample')!;
    expect(look(text).name).toBe('none');
    expect(look(text).fill).toBe(look(text).color);
  });

  test('a highlight colour can be chosen', async () => {
    const page = await mount(sample());
    const text = get(page, '.sample');
    text.style.setProperty('--shimmer-color', 'rgb(255, 0, 0)');
    expect(look(text).image).toContain('rgb(255, 0, 0)');
  });

  test('the text is plain and still in forced colours', async (context) => {
    await forced('active');
    // WebKit has no forced colours.
    if (!matchMedia('(forced-colors: active)').matches) context.skip();
    const page = await mount(sample());
    const text = get(page, '.sample');

    expect(look(text).name).toBe('none');
    expect(look(text).image).toBe('none');
    // The system paints its own colour on its dark canvas, whatever the page says.
    expect(look(text).fill).not.toBe('rgba(0, 0, 0, 0)');
    expect((await paint(text)).marked()).toBeGreaterThan(200);
  });
});

describe('no-scrollbar', () => {
  test('hides the bar and keeps the scrolling', async () => {
    const page = await mount(`<style>${noScrollbar.cssText}</style>
      <div id="bare" style="width: 100px; height: 100px; overflow: scroll"><div style="height: 300px"></div></div>
      <div id="hidden" class="no-scrollbar" style="width: 100px; height: 100px; overflow: scroll"><div style="height: 300px"></div></div>`);
    const element = get(page, '#hidden');

    expect(element.clientWidth).toBe(100);
    expect(getComputedStyle(element).scrollbarWidth).toBe('none');
    element.scrollTop = 50;
    expect(element.scrollTop).toBe(50);
  });
});
