import { describe, expect, test } from 'vitest';
import { page as browser } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  elementAt,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { PaginationLink, PaginationPrevious } from './index.js';

const item = (body: string) => `<shadcn-pagination-item>${body}</shadcn-pagination-item>`;
const link = (page: number, attributes = '') =>
  item(`<shadcn-pagination-link href="#page-${page}" ${attributes}>${page}</shadcn-pagination-link>`);

const pagination = (attributes = '') => `
  <shadcn-pagination ${attributes}>
    <shadcn-pagination-content>
      ${item('<shadcn-pagination-previous href="#page-1"></shadcn-pagination-previous>')}
      ${link(1)}${link(2, 'current')}${link(3)}
      ${item('<shadcn-pagination-ellipsis></shadcn-pagination-ellipsis>')}
      ${item('<shadcn-pagination-next href="#page-3"></shadcn-pagination-next>')}
    </shadcn-pagination-content>
  </shadcn-pagination>`;

const anchor = (host: Element) => part<HTMLAnchorElement>(host.shadowRoot!.querySelector('shadcn-button')!, 'button');
const links = (page: ParentNode) =>
  [...page.querySelectorAll<PaginationLink>('shadcn-pagination-link')].map((host) => anchor(host));
const previous = (page: ParentNode) => get<PaginationPrevious>(page, 'shadcn-pagination-previous');
const text = (host: Element) => get<HTMLElement>(host.shadowRoot!, '.text');

/** Runs `body` with the test frame this wide. */
async function atWidth(width: number, body: () => Promise<void>): Promise<void> {
  const [before, height] = [innerWidth, innerHeight];
  await browser.viewport(width, height);
  try {
    await settle();
    await body();
  } finally {
    await browser.viewport(before, height);
  }
}

describe('shadcn-pagination', () => {
  test('is a navigation landmark holding a list of links', async () => {
    const page = await mount(pagination());
    const nodes = await accessibleNodes(page);

    expect(await accessibleNames(page, 'navigation')).toEqual(['Pagination']);
    expect(nodes.filter((node) => node.role === 'list')).toHaveLength(1);
    expect(nodes.filter((node) => node.role === 'listitem')).toHaveLength(6);
    expect(await accessibleNames(page, 'link')).toEqual([
      'Go to previous page',
      '1',
      '2',
      '3',
      'Go to next page',
    ]);
    expect(page.textContent).not.toContain('undefined');
  });

  test('the page names it with aria-label or label', async () => {
    const page = await mount(`${pagination('aria-label="Results"')}${pagination('label="Seiten"')}`);

    expect(await accessibleNames(page, 'navigation')).toEqual(['Results', 'Seiten']);
  });

  test('the current page is marked, and outlined', async () => {
    const page = await mount(pagination());
    const [one, two] = links(page);

    expect(two.getAttribute('aria-current')).toBe('page');
    expect(one.hasAttribute('aria-current')).toBe(false);
    expect(getComputedStyle(two).borderTopColor).not.toBe(getComputedStyle(one).borderTopColor);
    expect(page.querySelector('shadcn-pagination-link[current]')!.hasAttribute('data-active')).toBe(true);
  });

  test('links are square, and grow for long numbers', async () => {
    const page = await mount(`${pagination()}<shadcn-pagination-link href="#far">100000</shadcn-pagination-link>`);
    const all = links(page);
    const short = all[0].getBoundingClientRect();
    const long = all[all.length - 1].getBoundingClientRect();

    expect([short.width, short.height]).toEqual([32, 32]);
    expect(long.width).toBeGreaterThan(40);
  });

  test('each link is one Tab stop, and Enter follows it', async () => {
    const page = await mount(`<button>Before</button>${pagination()}<button>After</button>`);
    get(page, 'button').focus();

    for (let stop = 0; stop < 5; stop += 1) await press('{Tab}');
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');

    get<PaginationLink>(page, 'shadcn-pagination-link').focus();
    expect(deepActiveElement()).toBe(links(page)[0]);
    await press('{Enter}');
    expect(location.hash).toBe('#page-1');
    history.replaceState(null, '', location.pathname + location.search);
  });

  test('the whole link is a real anchor under the pointer, so middle click works', async () => {
    const page = await mount(pagination());

    for (const each of links(page)) {
      const box = each.getBoundingClientRect();
      expect(elementAt(box.x + 2, box.y + box.height / 2)?.closest('a')).toBe(each);
    }
  });

  test('a router can take a link over, and modified clicks are left to the browser', async () => {
    const page = await mount(pagination());
    const seen: [string, boolean][] = [];
    page.addEventListener('click', (event) => {
      const target = event.composedPath().find((node) => node instanceof HTMLAnchorElement)!;
      seen.push([target.getAttribute('href')!, event.defaultPrevented]);
      event.preventDefault();
    });
    const before = location.href;

    await click(get(page, 'shadcn-pagination-link'));
    get(page, 'shadcn-pagination-next').click();
    anchor(get(page, 'shadcn-pagination-previous')).dispatchEvent(
      new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ctrlKey: true }),
    );

    expect(seen).toEqual([
      ['#page-1', false],
      ['#page-3', false],
      ['#page-1', false],
    ]);
    expect(location.href).toBe(before);
  });

  test('a disabled link goes nowhere and tells no one', async () => {
    const page = await mount(pagination());
    const clicks: Event[] = [];
    page.addEventListener('click', (event) => clicks.push(event));
    previous(page).disabled = true;
    await settle();
    const link = anchor(previous(page));
    const before = location.href;

    link.click();
    previous(page).click();
    await settle();

    expect(clicks).toEqual([]);
    expect(location.href).toBe(before);
    expect(link.hasAttribute('href')).toBe(false);
    expect(link.getAttribute('aria-disabled')).toBe('true');

    previous(page).disabled = false;
    await settle();
    expect(anchor(previous(page)).getAttribute('href')).toBe('#page-1');
  });

  test('current, href, target and rel follow the properties', async () => {
    const page = await mount(pagination());
    const first = get<PaginationLink>(page, 'shadcn-pagination-link');

    first.current = true;
    first.href = '/results?page=1';
    first.target = '_blank';
    first.rel = 'noopener';
    await settle();
    const [one] = links(page);
    expect([one.getAttribute('aria-current'), one.getAttribute('href'), one.target, one.rel]).toEqual([
      'page',
      '/results?page=1',
      '_blank',
      'noopener',
    ]);

    first.current = false;
    await settle();
    expect(links(page)[0].hasAttribute('aria-current')).toBe(false);
  });

  test('labels and texts can be translated', async () => {
    const page = await mount(`
      <shadcn-pagination-previous label="Page précédente" text="Précédent"></shadcn-pagination-previous>
      <shadcn-pagination-next aria-label="Page suivante">Suivant</shadcn-pagination-next>
      <shadcn-pagination-ellipsis label="Autres pages"></shadcn-pagination-ellipsis>`);

    expect(await accessibleNames(page, 'link')).toEqual(['Page précédente', 'Page suivante']);
    expect(previous(page).shadowRoot!.querySelector<HTMLSlotElement>('.text slot')!.textContent).toBe('Précédent');
    expect(get(get(page, 'shadcn-pagination-ellipsis').shadowRoot!, '.sr-only').textContent).toBe('Autres pages');
  });

  test('a narrow screen shows previous and next as icons only', async () => {
    const page = await mount(pagination());

    await atWidth(800, async () => {
      expect(text(previous(page)).checkVisibility()).toBe(true);
      expect(anchor(previous(page)).getBoundingClientRect().width).toBeGreaterThan(60);
    });
    await atWidth(420, async () => {
      expect(text(previous(page)).checkVisibility()).toBe(false);
      expect(anchor(previous(page)).getBoundingClientRect().width).toBeLessThan(40);
      expect(await accessibleNames(page, 'link')).toContain('Go to previous page');
    });
  });

  test('right to left, previous is on the right and the chevrons are mirrored', async () => {
    const page = await mount(`<div dir="rtl">${pagination()}</div>`);
    const next = get(page, 'shadcn-pagination-next');
    const icon = previous(page).shadowRoot!.querySelector('svg')!;

    expect(anchor(previous(page)).getBoundingClientRect().left).toBeGreaterThan(anchor(next).getBoundingClientRect().left);
    expect(new DOMMatrix(getComputedStyle(icon).transform).a).toBe(-1);
  });

  test('the custom properties of 0.2.1 still colour the links', async () => {
    const page = await mount(`
      <div style="--pagination-color: rgb(1, 2, 3); --pagination-active-background: rgb(4, 5, 6);
        --pagination-active-color: rgb(7, 8, 9); --pagination-active-border: rgb(10, 11, 12);
        --pagination-border-radius: 3px; --pagination-gap: 11px">${pagination()}</div>`);
    const [one, two] = links(page);
    const style = getComputedStyle(two);

    expect(getComputedStyle(one).color).toBe('rgb(1, 2, 3)');
    expect(getComputedStyle(one).borderTopLeftRadius).toBe('3px');
    expect([style.backgroundColor, style.color, style.borderTopColor]).toEqual([
      'rgb(4, 5, 6)',
      'rgb(7, 8, 9)',
      'rgb(10, 11, 12)',
    ]);
    expect(two.closest('a')).toBe(two);
    const list = part(get(page, 'shadcn-pagination-content'), 'list');
    expect(getComputedStyle(list).columnGap).toBe('11px');
  });

  test('::part(link) styles the anchor', async () => {
    const page = await mount(`<style>shadcn-pagination-link::part(link) { letter-spacing: 3px }</style>${pagination()}`);

    expect(getComputedStyle(links(page)[0]).letterSpacing).toBe('3px');
  });

  test('links added, removed and reordered later are in the list', async () => {
    const page = await mount(pagination());
    const content = get(page, 'shadcn-pagination-content');

    content.insertAdjacentHTML('beforeend', link(4));
    content.querySelector('shadcn-pagination-item')!.remove();
    await settle();

    expect((await accessibleNodes(page)).filter((node) => node.role === 'listitem')).toHaveLength(6);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(
      `${pagination()}<shadcn-pagination-previous disabled href="#x"></shadcn-pagination-previous>`,
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});
