import { describe, expect, test } from 'vitest';
import { axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { AspectRatio } from './index.js';

const boxed = (attributes: string, content = '<div></div>', width = 320) =>
  mount(`<div style="width: ${width}px"><shadcn-aspect-ratio ${attributes}>${content}</shadcn-aspect-ratio></div>`);

const size = (element: Element) => {
  const box = element.getBoundingClientRect();
  return [Math.round(box.width), Math.round(box.height)];
};

const host = (page: ParentNode) => get<AspectRatio>(page, 'shadcn-aspect-ratio');

describe('shadcn-aspect-ratio', () => {
  test.each([
    ['', 320],
    ['ratio="2"', 160],
    ['ratio="16 / 9"', 180],
    ['ratio="16/9"', 180],
    ['ratio="1.7777778"', 180],
    ['ratio="0.5"', 640],
  ])('%s gives a box of that shape', async (attributes, height) => {
    const page = await boxed(attributes);

    expect(size(host(page))).toEqual([320, height]);
  });

  test.each(['0', '-1', 'wide', '16 / 0', '', '1 / 2 / 3'])('ratio="%s" falls back to a square', async (ratio) => {
    const page = await boxed(`ratio="${ratio}"`);

    expect(size(host(page))).toEqual([320, 320]);
    expect(host(page).ratio).toBe(1);
  });

  test('a script sets the ratio as a number or as a fraction', async () => {
    const page = await boxed('');

    host(page).ratio = '4 / 3';
    await settle();
    expect(size(host(page))).toEqual([320, 240]);
    expect(host(page).ratio).toBeCloseTo(4 / 3);

    host(page).ratio = 4;
    await settle();
    expect(size(host(page))).toEqual([320, 80]);
    expect(host(page).ratio).toBe(4);
  });

  test('removing the attribute makes it square again', async () => {
    const page = await boxed('ratio="2"');
    host(page).removeAttribute('ratio');
    await settle();

    expect(size(host(page))).toEqual([320, 320]);
  });

  test('content fills the box, and what does not fit does not stretch it', async () => {
    const page = await boxed('ratio="2"', '<div><div style="height: 900px"></div></div>');

    expect(size(host(page))).toEqual([320, 160]);
    expect(size(get(page, 'shadcn-aspect-ratio > div'))).toEqual([320, 160]);
  });

  test('keeps its shape as the container changes', async () => {
    const page = await boxed('ratio="2"');
    get(page, 'div').style.width = '200px';

    expect(size(host(page))).toEqual([200, 100]);
  });

  test('a border radius on the element clips the content', async () => {
    const page = await boxed('ratio="1" style="border-radius: 80px"', '<div style="background: red"></div>');
    const box = getComputedStyle(part(host(page), 'container'));

    // Read from the styles: WebKit's hit testing ignores rounded corners it does paint.
    expect([box.borderTopLeftRadius, box.overflow]).toEqual(['80px', 'hidden']);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await boxed('ratio="16 / 9"', '<img alt="A grey box" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">');

    expect(await axeViolations(page)).toEqual([]);
  });
});
