import { describe, expect, test } from 'vitest';
import { accessibleNodes, axeViolations, get, mount, part } from '../../../test/helpers.js';
import './index.js';

const variants = ['h1', 'h2', 'h3', 'h4', 'p', 'blockquote', 'list', 'lead', 'large', 'small', 'muted', 'inline-code'];
const sample = (variant: string, attributes = '') =>
  `<shadcn-typography variant="${variant}" ${attributes}>${
    variant === 'list' ? '<li>First</li><li>Second</li>' : `The ${variant} text`
  }</shadcn-typography>`;
const text = (page: Element, selector = 'shadcn-typography') => part(get(page, selector), 'text');
const styleOf = (page: Element, variant: string) => getComputedStyle(text(page, `[variant="${variant}"]`));

describe('shadcn-typography', () => {
  test('draws each variant as the element it stands for', async () => {
    const page = await mount(variants.map((variant) => sample(variant)).join(''));

    expect([...page.querySelectorAll('shadcn-typography')].map((each) => part(each, 'text').localName)).toEqual([
      'h1', 'h2', 'h3', 'h4', 'p', 'blockquote', 'ul', 'p', 'div', 'small', 'p', 'code',
    ]);
    const nodes = await accessibleNodes(page);
    expect(nodes.filter((node) => node.role === 'heading').map((node) => [node.level, node.name])).toEqual([
      [1, 'The h1 text'],
      [2, 'The h2 text'],
      [3, 'The h3 text'],
      [4, 'The h4 text'],
    ]);
    expect(nodes.filter((node) => node.role === 'list')).toHaveLength(1);
    expect(nodes.filter((node) => node.role === 'listitem')).toHaveLength(2);
  });

  test('has the sizes and weights of the docs page', async () => {
    const page = await mount(variants.map((variant) => sample(variant)).join(''));
    const look = (variant: string) => {
      const style = styleOf(page, variant);
      return [style.fontSize, style.fontWeight, style.lineHeight];
    };

    expect(variants.filter((each) => !['list', 'blockquote', 'inline-code'].includes(each)).map(look)).toEqual([
      ['36px', '800', '40px'],
      ['30px', '600', '36px'],
      ['24px', '600', '32px'],
      ['20px', '600', '28px'],
      ['16px', '400', '28px'],
      ['20px', '400', '28px'],
      ['18px', '600', '28px'],
      ['14px', '500', '14px'],
      ['14px', '400', '20px'],
    ]);
    expect(styleOf(page, 'h2').borderBottomWidth).toBe('1px');
    expect(styleOf(page, 'blockquote').fontStyle).toBe('italic');
    expect(styleOf(page, 'inline-code').fontSize).toBe('14px');
  });

  test('headings use --font-heading when the page sets it', async () => {
    const page = await mount(`<div style="--font-heading: serif">${sample('h2')}</div>`);

    expect(styleOf(page, 'h2').fontFamily).toBe('serif');
  });

  test('spaces what follows other content, and not what comes first', async () => {
    const page = await mount(`<div>${sample('h2')}${sample('p')}${sample('p')}${sample('h3')}</div><div>${sample('p')}</div>`);
    const margins = [...page.querySelectorAll('shadcn-typography')].map(
      (each) => getComputedStyle(part(each, 'text')).marginTop,
    );

    expect(margins).toEqual(['0px', '24px', '24px', '32px', '0px']);
  });

  test('keeps list items apart under a page reset', async () => {
    const page = await mount(sample('list'));
    const [first, second] = [...page.querySelectorAll('li')].map((each) => each.getBoundingClientRect());

    expect(second.top - first.bottom).toBe(8);
    expect(getComputedStyle(get(page, 'li')).display).toBe('list-item');
  });

  test('underlines links in running text', async () => {
    const page = await mount('<shadcn-typography>Read <a href="#plan">the plan</a>.</shadcn-typography>');
    const link = getComputedStyle(get(page, 'a'));

    expect(link.textDecorationLine).toBe('underline');
    expect(link.fontWeight).toBe('500');
  });

  test('right to left, the quote line and the list indent are on the right', async () => {
    const page = await mount(`<div dir="rtl">${sample('blockquote')}${sample('list')}</div>`);

    expect(styleOf(page, 'blockquote').borderRightWidth).toBe('2px');
    expect(styleOf(page, 'blockquote').borderLeftWidth).toBe('0px');
    expect(styleOf(page, 'list').paddingRight).toBe('24px');
  });

  test('wraps long words', async () => {
    const page = await mount(`<div style="width: 120px"><shadcn-typography variant="h1">${'x'.repeat(40)}</shadcn-typography></div>`);

    expect(text(page).scrollWidth).toBeLessThanOrEqual(120);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(
      variants.map((variant) => sample(variant)).join('') + '<shadcn-typography>A <a href="#x">link</a></shadcn-typography>',
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});
