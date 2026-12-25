import { describe, expect, test, vi } from 'vitest';
import { get, mount } from '../../test/helpers.js';
import { paint } from '../../test/paint.js';
import { registerScrollFadeProperties, scrollFade } from './scroll-fade.js';

/* A black block in the scroller on the white page: a faded edge is light. */
const block = (width: number, height: number) =>
  `<div style="width: ${width}px; height: ${height}px; background: #000"></div>`;

const scroller = (classes: string, content = block(100, 600), attributes = '') => `
  <div ${attributes}>
    <div id="scroller" class="${classes} no-bar" style="width: 100px; height: 200px; overflow: auto">${content}</div>
  </div>`;

const styles = (css = scrollFade.cssText) => `<style>${css} .no-bar { scrollbar-width: none }</style>`;

/** How light the middle of each edge is, 1px in. */
async function edges(element: Element) {
  const shot = await paint(element);
  return { top: shot.at(50, 1), bottom: shot.at(50, 198), left: shot.at(1, 100), right: shot.at(98, 100) };
}

const faded = (lightness: number) => lightness > 200;
const solid = (lightness: number) => lightness < 40;

async function shows(element: Element, expected: Record<string, 'faded' | 'solid'>) {
  await vi.waitFor(
    async () => {
      const now = await edges(element);
      for (const [edge, look] of Object.entries(expected)) {
        const value = now[edge as keyof typeof now];
        expect((look === 'faded' ? faded : solid)(value), `${edge} should be ${look}, lightness ${value}`).toBe(true);
      }
    },
    { timeout: 4000 },
  );
}

describe('scroll-fade', () => {
  test('fades the edges there is more beyond', async () => {
    const page = await mount(styles() + scroller('scroll-fade'));
    const element = get(page, '#scroller');

    await shows(element, { top: 'solid', bottom: 'faded' });
    element.scrollTop = 200;
    await shows(element, { top: 'faded', bottom: 'faded' });
    element.scrollTop = 400;
    await shows(element, { top: 'faded', bottom: 'solid' });
  });

  test('fades nothing that does not scroll', async () => {
    const page = await mount(styles() + scroller('scroll-fade', block(100, 200)));
    await shows(get(page, '#scroller'), { top: 'solid', bottom: 'solid' });
  });

  test.each([
    ['ltr', 'left', 'right'],
    ['rtl', 'right', 'left'],
  ])('scroll-fade-x follows the reading direction, %s', async (dir, start, end) => {
    const page = await mount(styles() + scroller('scroll-fade-x', block(500, 200), `dir="${dir}"`));
    const element = get(page, '#scroller');

    await shows(element, { [start]: 'solid', [end]: 'faded' });
    element.scrollLeft = dir === 'rtl' ? -200 : 200;
    await shows(element, { [start]: 'faded', [end]: 'faded' });
    element.scrollLeft = dir === 'rtl' ? -400 : 400;
    await shows(element, { [start]: 'faded', [end]: 'solid' });
  });

  test.each([
    ['ltr', 'scroll-fade-s', { left: 'solid', right: 'solid' }, { left: 'faded', right: 'solid' }],
    ['rtl', 'scroll-fade-s', { left: 'solid', right: 'solid' }, { left: 'solid', right: 'faded' }],
    ['ltr', 'scroll-fade-l', { left: 'solid', right: 'solid' }, { left: 'faded', right: 'solid' }],
    // Right to left the content starts at the right, so there is more on the left from the start.
    ['rtl', 'scroll-fade-l', { left: 'faded', right: 'solid' }, { left: 'faded', right: 'solid' }],
  ] as const)('%s: %s fades its own edge only', async (dir, classes, atStart, inMiddle) => {
    const page = await mount(styles() + scroller(classes, block(500, 200), `dir="${dir}"`));
    const element = get(page, '#scroller');

    await shows(element, atStart);
    element.scrollLeft = dir === 'rtl' ? -200 : 200;
    await shows(element, inMiddle);
  });

  test('scroll-fade-t and scroll-fade-b fade one edge', async () => {
    const page = await mount(styles() + scroller('scroll-fade-t'));
    const element = get(page, '#scroller');
    element.scrollTop = 200;
    await shows(element, { top: 'faded', bottom: 'solid' });

    element.className = 'scroll-fade-b no-bar';
    await shows(element, { top: 'solid', bottom: 'faded' });
  });

  test.each(['scroll-fade-none scroll-fade', 'scroll-fade-t scroll-fade-none'])('%s has no fade', async (classes) => {
    const page = await mount(styles() + scroller(classes));
    const element = get(page, '#scroller');
    element.scrollTop = 200;
    await shows(element, { top: 'solid', bottom: 'solid' });
  });

  test('the size of each edge can be set', async () => {
    const page = await mount(
      styles() + scroller('scroll-fade', block(100, 600), 'style="--scroll-fade-t-size: 80px; --scroll-fade-b-size: 0px"'),
    );
    const element = get(page, '#scroller');
    element.scrollTop = 200;

    await vi.waitFor(async () => {
      const shot = await paint(element);
      expect(shot.at(50, 40)).toBeGreaterThan(80);
      expect(shot.at(50, 40)).toBeLessThan(180);
      expect(solid(shot.at(50, 198))).toBe(true);
    });
  });

  test('a scroller inside a faded one keeps its own edges', async () => {
    const inner = scroller('scroll-fade', block(100, 600)).replace('id="scroller"', 'id="inner"');
    const page = await mount(styles() + scroller('scroll-fade-none', `${inner}${block(100, 400)}`));
    await shows(get(page, '#inner'), { top: 'solid', bottom: 'faded' });
  });

  test('in a shadow root the fade grows with the scroll once registered', async () => {
    const page = await mount('<div id="host"></div>');
    // As a component does: before it has drawn anything.
    registerScrollFadeProperties();
    registerScrollFadeProperties();
    const root = get(page, '#host').attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [scrollFade.styleSheet!];
    root.innerHTML = `<div id="scroller" class="scroll-fade" style="width: 100px; height: 200px; overflow: auto;
      scrollbar-width: none; --scroll-fade-reveal: 100px">${block(100, 600)}</div>`;
    const element = root.querySelector('#scroller')!;

    await shows(element, { top: 'solid', bottom: 'faded' });
    // Under half of the way: an animation that cannot interpolate would still show nothing.
    element.scrollTop = 40;
    await vi.waitFor(async () => expect((await paint(element)).at(50, 2)).toBeGreaterThan(20));
    element.scrollTop = 200;
    await shows(element, { top: 'faded', bottom: 'faded' });
  });

  test('without scroll-driven animations the edges stay faded', async () => {
    // What such a browser makes of the stylesheet: neither condition is known.
    const css = scrollFade.cssText.replaceAll('(animation-timeline: scroll())', '(animation-timeline: unknown())');
    const page = await mount(styles(css) + scroller('scroll-fade'));
    const element = get(page, '#scroller');

    await shows(element, { top: 'faded', bottom: 'faded' });
    element.scrollTop = 400;
    await shows(element, { top: 'faded', bottom: 'faded' });
    element.className = 'scroll-fade scroll-fade-none no-bar';
    await shows(element, { top: 'solid', bottom: 'solid' });
  });
});
