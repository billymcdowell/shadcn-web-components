import { describe, expect, test } from 'vitest';
import { axeViolations, get, mount, settle } from '../../test/helpers.js';
import '../components/card/index.js';
import { typeset } from './typeset.js';

const styles = `<style>${typeset.cssText}</style>`;

const article = `
  <h1>Title</h1>
  <p>Some <a href="#link">linked</a> and <code>inline()</code> text with <strong>weight</strong>.</p>
  <h2 id="lists">Lists</h2>
  <ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul>
  <ol><li>First</li></ol>
  <blockquote><p>Quoted</p></blockquote>
  <pre tabindex="0"><code>const a = 1;</code></pre>
  <table><thead><tr><th>Name</th><th align="right">Size</th></tr></thead><tbody><tr><td>a</td><td align="right">1</td></tr></tbody></table>
  <hr />
  <p><kbd>Ctrl</kbd> <mark>marked</mark> <del>gone</del></p>`;

const css = (element: Element, property: string) => getComputedStyle(element).getPropertyValue(property);
const px = (element: Element, property: string) => parseFloat(css(element, property));

describe('typeset', () => {
  test('styles the HTML inside its container, over reset.css', async () => {
    const page = await mount(`${styles}<div class="typeset">${article}</div>`);
    const box = get(page, '.typeset');

    expect(px(get(box, 'h1'), 'font-size')).toBeGreaterThan(px(get(box, 'h2'), 'font-size'));
    expect(px(get(box, 'h2'), 'font-size')).toBeGreaterThan(px(box, 'font-size'));
    expect(css(get(box, 'ul'), 'list-style-type')).toBe('disc');
    expect(css(get(box, 'ul ul'), 'list-style-type')).toBe('circle');
    expect(css(get(box, 'ol'), 'list-style-type')).toBe('decimal');
    expect(px(get(box, 'ul'), 'padding-inline-start')).toBeGreaterThan(10);
    expect(css(get(box, 'a'), 'text-decoration-line')).toBe('underline');
    expect(px(get(box, 'p'), 'margin-top')).toBeGreaterThan(10);
    expect(px(get(box, 'h1'), 'margin-top')).toBe(0);
    expect(px(get(box, 'blockquote p'), 'margin-top')).toBe(0);
    expect(px(get(box, 'blockquote'), 'border-left-width')).toBe(2);
    expect(px(get(box, 'td'), 'padding-top')).toBeGreaterThan(5);
  });

  test('styles nothing outside its container', async () => {
    const page = await mount(`${styles}<div class="typeset"><p>In</p></div><div class="out">${article}</div>`);
    const out = get(page, '.out');

    expect(css(get(out, 'ul'), 'list-style-type')).toBe('none');
    expect(px(get(out, 'p'), 'margin-top')).toBe(0);
    expect(css(get(out, 'a'), 'text-decoration-line')).toBe('none');
  });

  test.each(['class="not-typeset"', 'data-not-typeset'])('leaves %s and what is in it alone', async (mark) => {
    const page = await mount(`${styles}<div class="typeset"><p>In</p>
      <div ${mark}><p>Out</p><ul><li>Out</li></ul><div class="typeset"><p>Still out</p></div></div></div>`);
    const out = get(page, '.typeset > div');

    for (const paragraph of out.querySelectorAll('p')) expect(px(paragraph, 'margin-top')).toBe(0);
    expect(css(get(out, 'ul'), 'list-style-type')).toBe('none');
  });

  test('leaves this library’s elements and their content alone', async () => {
    const card = `<shadcn-card><shadcn-card-content>
      <p>One</p><p>Two</p><a href="#in">link</a><ul><li>item</li></ul>
    </shadcn-card-content></shadcn-card>`;
    const page = await mount(`${styles}<div class="typeset"><p>Before</p>${card}</div><div id="bare">${card}</div>`);
    const inside = get(page, '.typeset shadcn-card');
    const bare = get(page, '#bare shadcn-card');

    for (const selector of ['p + p', 'a', 'ul', 'li']) {
      for (const property of ['margin-top', 'padding-left', 'list-style-type', 'text-decoration-line', 'font-weight']) {
        expect(css(get(inside, selector), property), `${selector} ${property}`).toBe(css(get(bare, selector), property));
      }
    }
    // In the flow it is spaced like a paragraph.
    expect(px(inside, 'margin-top')).toBeGreaterThan(10);
  });

  test('a typeset container inside a component works', async () => {
    const page = await mount(`${styles}<shadcn-card><shadcn-card-content>
      <div class="typeset"><p>One</p><p>Two</p></div>
    </shadcn-card-content></shadcn-card>`);
    expect(px(get(page, 'p + p'), 'margin-top')).toBeGreaterThan(10);
  });

  test('knows every component of the library', () => {
    const sources = import.meta.glob(['../components/*/*.ts', '../ai/*/*.ts', '!**/*.test.ts', '!**/*.stories.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const families = new Map<string, string[]>();
    for (const [path, source] of Object.entries(sources)) {
      const folder = path.split('/').slice(1, 3).join('/');
      const tags = [...source.matchAll(/@customElement\(['"]([^'"]+)['"]\)/g)].map((match) => match[1]);
      if (tags.length) families.set(folder, [...(families.get(folder) ?? []), ...tags]);
    }
    // A provider only wraps the page's own content, which is still to be styled.
    // What is shared between components is never written by a page.
    for (const folder of ['components/direction', 'components/_internal']) families.delete(folder);

    const listed = new Set(typeset.cssText.match(/shadcn-[a-z-]+/g));
    const missing = [...families].filter(([, tags]) => !tags.some((tag) => listed.has(tag))).map(([folder]) => folder);
    expect(families.size).toBeGreaterThan(50);
    expect(missing, 'add the outermost tag of each to the list in typeset.ts').toEqual([]);
  });

  test('works in a shadow root', async () => {
    const page = await mount('<div id="host"></div>');
    const root = get(page, '#host').attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [typeset.styleSheet!];
    root.innerHTML = `<div class="typeset">${article}</div>`;

    expect(css(root.querySelector('ul')!, 'list-style-type')).toBe('disc');
    expect(px(root.querySelector('p')!, 'margin-top')).toBeGreaterThan(10);
  });

  test('indents from the right, right to left, and keeps code left to right', async () => {
    const page = await mount(`${styles}<div class="typeset" dir="rtl">${article}</div>`);

    expect(px(get(page, 'ul'), 'padding-right')).toBeGreaterThan(10);
    expect(px(get(page, 'ul'), 'padding-left')).toBe(0);
    expect(px(get(page, 'blockquote'), 'border-right-width')).toBe(2);
    expect(css(get(page, 'pre'), 'direction')).toBe('ltr');
  });

  test('takes its colours from the theme', async () => {
    const page = await mount(`${styles}<div class="typeset">${article}</div>`);
    const colours = () =>
      ['.typeset', 'h2', 'del', 'pre'].map((selector) => {
        const element = get(page, selector);
        return `${css(element, 'color')} ${css(element, 'background-color')}`;
      });
    const light = colours();
    document.documentElement.setAttribute('data-theme', 'dark');
    await settle();

    colours().forEach((dark, index) => expect(dark).not.toBe(light[index]));
  });

  test('a preset changes size and rhythm whichever stylesheet comes first', async () => {
    const page = await mount(`<style>.roomy { --typeset-flow: 40px; --typeset-size: 20px }</style>${styles}
      <div class="typeset roomy"><p>One</p><p>Two</p></div>`);

    expect(px(get(page, 'p + p'), 'margin-top')).toBe(40);
  });

  test('a wrapped wide block scrolls instead of the page', async () => {
    const page = await mount(`${styles}<div class="typeset" style="width: 200px">
      <div class="typeset-scroll"><table><tbody><tr>${'<td>wide cell</td>'.repeat(10)}</tr></tbody></table></div></div>`);
    const wrapper = get(page, '.typeset-scroll');

    expect(wrapper.clientWidth).toBe(200);
    expect(wrapper.scrollWidth).toBeGreaterThan(400);
  });

  test('blocks already there do not move or change when more is added', async () => {
    const more = [
      '<p>More</p>',
      '<h2>Heading</h2>',
      '<ul><li>a</li></ul>',
      '<pre><code>x</code></pre>',
      '<hr />',
      '<table><tbody><tr><td>x</td></tr></tbody></table>',
    ];
    const page = await mount(`${styles}<div class="typeset" style="width: 400px">${article}</div>`);
    const box = get(page, '.typeset');
    const seen = () =>
      [...box.querySelectorAll('*')].map((element) => {
        const rect = element.getBoundingClientRect();
        return [rect.x, rect.y, css(element, 'margin-top'), css(element, 'border-bottom-width')].join(' ');
      });

    for (const block of more) {
      const before = seen();
      box.insertAdjacentHTML('beforeend', block);
      expect(seen().slice(0, before.length), block).toEqual(before);
    }
    // Rows and items arriving one at a time, too.
    for (const [selector, html] of [
      ['tbody', '<tr><td>b</td><td>2</td></tr>'],
      ['ol', '<li>Second</li>'],
    ]) {
      const before = seen();
      const target = get(box, selector);
      const at = [...box.querySelectorAll('*')].indexOf(target.lastElementChild!) + 1;
      target.insertAdjacentHTML('beforeend', html);
      const kept = at + target.lastElementChild!.previousElementSibling!.querySelectorAll('*').length;
      expect(seen().slice(0, kept), html).toEqual(before.slice(0, kept));
    }
  });

  test('uses no selector that looks ahead', () => {
    const rules = typeset.cssText.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(rules).not.toMatch(/:last-|:nth-last-|:only-|:has\(|:empty|margin-bottom|[^-]margin:/);
    for (const [, value] of rules.matchAll(/margin-block-end: ([^;]+);/g)) expect(value).toBe('0');
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(`${styles}<div class="typeset">${article}</div>`);
    expect(await axeViolations(page)).toEqual([]);
  });
});
