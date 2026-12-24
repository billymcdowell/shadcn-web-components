import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../spinner/index.js';
import './index.js';
import type { Badge, BadgeVariant } from './badge.js';

const variants: BadgeVariant[] = ['default', 'secondary', 'destructive', 'outline', 'ghost', 'link'];
const icon = (at: string) => `<svg data-icon="${at}" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16"/></svg>`;
const box = (page: Element, selector = 'shadcn-badge') => part(get(page, selector), 'badge');

describe('shadcn-badge', () => {
  test('is text: not focusable and not a link', async () => {
    const page = await mount('<shadcn-badge>Draft</shadcn-badge>');

    await press('{Tab}');

    expect(deepActiveElement()).toBe(document.body);
    expect(await accessibleNames(page, 'link')).toEqual([]);
    expect(get(page, 'shadcn-badge').dataset).toMatchObject({ slot: 'badge', variant: 'default' });
  });

  test('with href is a link that takes focus, named by its text or aria-label', async () => {
    const page = await mount(`
      <shadcn-badge href="#release">Release</shadcn-badge>
      <shadcn-badge href="#inbox" aria-label="3 unread messages">3</shadcn-badge>`);

    expect(await accessibleNames(page, 'link')).toEqual(['Release', '3 unread messages']);
    await press('{Tab}');

    expect(deepActiveElement()).toBe(box(page));
    expect(getComputedStyle(box(page)).boxShadow).not.toBe('none');
    expect(box(page).getAttribute('href')).toBe('#release');
  });

  test('loses the link when href is removed', async () => {
    const page = await mount('<shadcn-badge href="#a">A</shadcn-badge>');

    get<Badge>(page, 'shadcn-badge').removeAttribute('href');
    await settle();

    expect(box(page).localName).toBe('span');
  });

  test.each(variants)('%s passes axe as text, as a link, and hovered, in light and dark', async (variant) => {
    const page = await mount(`
      <p><shadcn-badge variant="${variant}">Plain ${variant}</shadcn-badge>
      <shadcn-badge variant="${variant}" href="#x">Link ${variant}</shadcn-badge></p>
      <div style="background: var(--card); padding: 8px"><shadcn-badge variant="${variant}">On a card</shadcn-badge></div>`);

    expect(await axeViolations(page)).toEqual([]);

    const link = page.querySelectorAll('shadcn-badge')[1].getBoundingClientRect();
    await movePointer(link.x + link.width / 2, link.y + link.height / 2);
    await settle();

    expect(await axeViolations(page)).toEqual([]);
  });

  test('has the pill shape and size of the current look', async () => {
    const page = await mount('<shadcn-badge>New</shadcn-badge>');
    const style = getComputedStyle(box(page));

    expect(box(page).getBoundingClientRect().height).toBe(20);
    expect(style.paddingInlineStart).toBe('8px');
    expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(10);
    expect(style.fontWeight).toBe('500');
  });

  test.each(['ltr', 'rtl'])('%s: a marked icon is 12px, on the side it names, with less padding there', async (dir) => {
    const page = await mount(`<div dir="${dir}">
      <shadcn-badge id="start">${icon('inline-start')}Verified</shadcn-badge>
      <shadcn-badge id="end">Bookmark${icon('inline-end')}</shadcn-badge></div>`);
    for (const [id, near] of [
      ['#start', dir === 'ltr' ? 'left' : 'right'],
      ['#end', dir === 'ltr' ? 'right' : 'left'],
    ] as const) {
      const badge = box(page, id).getBoundingClientRect();
      const svg = get(page, `${id} svg`).getBoundingClientRect();
      expect(svg.width).toBe(12);
      expect(svg.x + svg.width / 2 < badge.x + badge.width / 2).toBe(near === 'left');
      expect(Math.abs(near === 'left' ? svg.left - badge.left : badge.right - svg.right)).toBeCloseTo(7, 0);
    }
  });

  test('a spinner in it is sized like an icon', async () => {
    const page = await mount(
      '<shadcn-badge variant="secondary"><shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner>Deleting</shadcn-badge>',
    );

    expect(get(page, 'shadcn-spinner').getBoundingClientRect().width).toBe(12);
    expect(box(page).getBoundingClientRect().height).toBe(20);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'status')).toEqual([]);
  });

  test('long text stays inside a narrow parent', async () => {
    const page = await mount(`
      <div style="width: 100px"><shadcn-badge>A very long label that cannot possibly fit here</shadcn-badge></div>`);

    expect(box(page).getBoundingClientRect().width).toBeLessThanOrEqual(100);
    expect(get(page, 'shadcn-badge').getBoundingClientRect().width).toBeLessThanOrEqual(100);
  });

  test('takes colors from its custom properties', async () => {
    const page = await mount(
      '<shadcn-badge style="--badge-bg: rgb(0, 0, 255); --badge-color: rgb(255, 255, 255)">Blue</shadcn-badge>',
    );

    expect(getComputedStyle(box(page)).backgroundColor).toBe('rgb(0, 0, 255)');
    expect(getComputedStyle(box(page)).color).toBe('rgb(255, 255, 255)');
  });
});
