import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import { paint } from '../../../test/paint.js';
import { shimmer } from '../../styles/shimmer.js';
import '../spinner/index.js';
import './index.js';
import type { Marker, MarkerContent, MarkerIcon } from './index.js';

const icon = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="9" /></svg>';
const parts = (text = 'Explored 4 files') => `
  <shadcn-marker-icon>${icon}</shadcn-marker-icon>
  <shadcn-marker-content>${text}</shadcn-marker-content>`;
const marker = (attributes = '', body = parts()) => `<shadcn-marker ${attributes}>${body}</shadcn-marker>`;

const root = (page: ParentNode) => get<Marker>(page, 'shadcn-marker');
const row = (page: ParentNode) => part(root(page), 'marker');
const iconOf = (page: ParentNode) => get<MarkerIcon>(page, 'shadcn-marker-icon');
const content = (page: ParentNode) => get<MarkerContent>(page, 'shadcn-marker-content');
const box = (element: Element) => element.getBoundingClientRect();
const css = (element: Element, property: string, pseudo?: string) =>
  getComputedStyle(element, pseudo).getPropertyValue(property);

describe('shadcn-marker', () => {
  test('lays the icon beside the text', async () => {
    const page = await mount(marker());

    expect(box(iconOf(page)).width).toBe(16);
    expect(box(get(page, 'svg')).width).toBe(16);
    expect(box(content(page)).left).toBe(box(iconOf(page)).right + 8);
    expect(css(row(page), 'font-size')).toBe('14px');
    expect(row(page).localName).toBe('div');
  });

  test('screen readers get the text and not the icon', async () => {
    const page = await mount(marker('', parts().replace('<svg', '<svg role="img" aria-label="Search"')));
    const nodes = await accessibleNodes(page);

    expect(nodes.filter((node) => node.role === 'img' || node.role === 'image')).toEqual([]);
  });

  test('separator draws a line each side of the words, centred', async () => {
    const page = await mount(`<div style="width: 400px">${marker('variant="separator"')}</div>`);
    const element = row(page);

    for (const line of ['::before', '::after']) expect(css(element, 'height', line)).toBe('1px');
    const left = box(iconOf(page)).left - box(element).left;
    const right = box(element).right - box(content(page)).right;
    expect(left).toBeGreaterThan(50);
    expect(Math.abs(left - right)).toBeLessThan(1);
  });

  test('a long separator wraps and stays inside', async () => {
    const page = await mount(`<div style="width: 200px">${marker('variant="separator"', parts('a long label '.repeat(8)))}</div>`);

    expect(box(content(page)).right).toBeLessThanOrEqual(box(row(page)).right);
    expect(box(content(page)).height).toBeGreaterThan(30);
  });

  test('border draws a line under it', async () => {
    const page = await mount(marker('variant="border"'));

    expect(css(row(page), 'border-bottom-width')).toBe('1px');
    expect(css(row(page), 'padding-bottom')).toBe('8px');
  });

  test('the row can stack the icon over the text', async () => {
    const page = await mount(`<style>.stacked::part(marker) { flex-direction: column }</style>${marker('class="stacked"')}`);
    expect(box(content(page)).top).toBeGreaterThanOrEqual(box(iconOf(page)).bottom);
  });

  test('href makes it a link, underlined and reached by Tab', async () => {
    const page = await mount(marker('href="#files" target="_self" rel="next"'));
    const link = row(page) as HTMLAnchorElement;

    expect(link.localName).toBe('a');
    expect([link.getAttribute('href'), link.target, link.rel]).toEqual(['#files', '_self', 'next']);
    expect(css(link, 'text-decoration-line')).toBe('underline');
    await vi.waitFor(async () => expect(await accessibleNames(page, 'link')).toEqual(['Explored 4 files']));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(link);

    root(page).blur();
    root(page).focus();
    expect(deepActiveElement()).toBe(link);
  });

  test('a slotted button is the button, and fills the row', async () => {
    const page = await mount(marker('', `<button type="button">${parts('Revert this change')}</button>`));
    const button = get<HTMLButtonElement>(page, 'button');
    const pressed = vi.fn();
    button.addEventListener('click', pressed);

    expect(box(button).width).toBe(box(row(page)).width);
    expect(box(content(page)).left).toBe(box(iconOf(page)).right + 8);
    expect(css(button, 'color')).toBe(css(row(page), 'color'));
    await vi.waitFor(async () => expect(await accessibleNames(page, 'button')).toEqual(['Revert this change']));
    await press('{Tab}');
    await press('{Enter}');
    await press(' ');
    await click(button);
    expect(pressed).toHaveBeenCalledTimes(3);
  });

  test('a slotted link is underlined though the page’s reset removes underlines', async () => {
    const page = await mount(marker('', `<a href="#pr">${parts('View the pull request')}</a>`));
    const link = get(page, 'a');

    expect(css(link, 'text-decoration-line')).toBe('underline');
    link.parentElement!.style.setProperty('--marker-link-decoration', 'none');
    expect(css(link, 'text-decoration-line')).toBe('none');
  });

  test('a link in the text is underlined and darkens under the pointer', async () => {
    const page = await mount(marker('', parts('Opened <a href="#notes">the notes</a>')));
    const link = get(page, 'a');
    const resting = css(link, 'color');

    expect(css(link, 'text-decoration-line')).toBe('underline');
    await movePointer(box(link).x + 3, box(link).y + box(link).height / 2);
    await vi.waitFor(() => expect(css(link, 'color')).not.toBe(resting));
  });

  test('a status is a live region', async () => {
    const page = await mount(marker('role="status"', `
      <shadcn-marker-icon><shadcn-spinner></shadcn-spinner></shadcn-marker-icon>
      <shadcn-marker-content>Compacting conversation</shadcn-marker-content>`));
    const nodes = await accessibleNodes(page);

    expect(nodes.filter((node) => node.role === 'status')).toHaveLength(1);
    expect(box(get(page, 'shadcn-spinner')).width).toBe(16);
  });

  test('an icon alone is an image with the name the page gives', async () => {
    const page = await mount(marker('aria-label="Synced"', `<shadcn-marker-icon>${icon}</shadcn-marker-icon>`));

    await vi.waitFor(async () => {
      const images = (await accessibleNodes(page)).filter((node) => node.role === 'img' || node.role === 'image');
      expect(images.map((node) => node.name)).toEqual(['Synced']);
    });
  });

  test('a name given later is read too', async () => {
    const page = await mount(marker('', `<shadcn-marker-icon>${icon}</shadcn-marker-icon>`));
    root(page).setAttribute('aria-label', 'Synced');

    await vi.waitFor(async () => {
      const images = (await accessibleNodes(page)).filter((node) => node.role === 'img' || node.role === 'image');
      expect(images.map((node) => node.name)).toEqual(['Synced']);
    });
  });

  test.each(['shimmer', 'class="shimmer"'])('%s sweeps across the words', async (how) => {
    const page = await mount(
      `<style>${shimmer.cssText}</style>${marker('', `<shadcn-marker-content ${how}>Thinking about it</shadcn-marker-content>`)}`,
    );
    const element = how === 'shimmer' ? part(content(page), 'content') : content(page);

    expect(css(element, 'animation-name')).toBe('shadcn-shimmer');
    expect(css(element, '-webkit-text-fill-color')).toBe('rgba(0, 0, 0, 0)');
    for (const animation of element.getAnimations()) animation.pause();
    await vi.waitFor(async () => expect((await paint(content(page))).marked()).toBeGreaterThan(50));
  });

  test('shimmer can be turned off again', async () => {
    const page = await mount(marker('', '<shadcn-marker-content shimmer>Done</shadcn-marker-content>'));
    content(page).shimmer = false;
    await settle();

    expect(css(part(content(page), 'content'), 'animation-name')).toBe('none');
  });

  test('right to left the icon comes first from the right', async () => {
    const page = await mount(`<div dir="rtl">${marker()}</div>`);

    expect(box(iconOf(page)).right).toBeCloseTo(box(row(page)).right, 0);
    expect(box(content(page)).right).toBeCloseTo(box(iconOf(page)).left - 8, 0);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(
      [
        marker(),
        marker('variant="separator"'),
        marker('variant="border"', parts('Opened <a href="#notes">the notes</a>')),
        marker('href="#files"'),
        marker('', `<button type="button">${parts()}</button>`),
        marker('', `<a href="#pr">${parts()}</a>`),
        marker('role="status"', '<shadcn-marker-content shimmer>Thinking</shadcn-marker-content>'),
        marker('aria-label="Synced"', `<shadcn-marker-icon>${icon}</shadcn-marker-icon>`),
      ].join(''),
    );
    expect(await axeViolations(page)).toEqual([]);
  });
});
