import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dropdown-menu/index.js';
import './index.js';
import type { BreadcrumbLink } from './index.js';

const item = (body: string) => `<shadcn-breadcrumb-item>${body}</shadcn-breadcrumb-item>`;
const link = (text: string, attributes = `href="#${text}"`) =>
  `<shadcn-breadcrumb-link ${attributes}>${text}</shadcn-breadcrumb-link>`;
const separator = '<shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>';

const trail = [
  item(link('Home')),
  item('<shadcn-breadcrumb-ellipsis></shadcn-breadcrumb-ellipsis>'),
  item(link('Components')),
  item('<shadcn-breadcrumb-page>Breadcrumb</shadcn-breadcrumb-page>'),
].join(separator);

const breadcrumb = `<shadcn-breadcrumb><shadcn-breadcrumb-list>${trail}</shadcn-breadcrumb-list></shadcn-breadcrumb>`;
/** As in 0.2.1, with no list element. */
const legacy = `<shadcn-breadcrumb>${trail}</shadcn-breadcrumb>`;

const roles = async (page: Element) => (await accessibleNodes(page)).map((node) => node.role);
const centreY = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.y + box.height / 2;
};

describe.each([
  ['with a list', breadcrumb],
  ['without a list element', legacy],
])('shadcn-breadcrumb %s', (_name, markup) => {
  test('is a navigation landmark holding a list of the crumbs', async () => {
    const page = await mount(markup);
    const found = await roles(page);

    expect(await accessibleNames(page, 'navigation')).toEqual(['breadcrumb']);
    expect(found.filter((role) => role === 'list')).toHaveLength(1);
    expect(found.filter((role) => role === 'listitem')).toHaveLength(4);
    expect(await accessibleNames(page, 'link')).toEqual(['Home', 'Components', 'Breadcrumb']);
  });

  test('lays the crumbs out in one row', async () => {
    const page = await mount(markup);
    const tops = [...page.querySelectorAll('shadcn-breadcrumb-item, shadcn-breadcrumb-separator')].map(centreY);

    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(2);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(markup);

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-breadcrumb', () => {
  test('the page names it with aria-label or label', async () => {
    const page = await mount(`
      <shadcn-breadcrumb aria-label="You are here">${item(link('Home'))}</shadcn-breadcrumb>
      <shadcn-breadcrumb label="Fil d'Ariane">${item(link('Accueil'))}</shadcn-breadcrumb>`);

    expect(await accessibleNames(page, 'navigation')).toEqual(['You are here', "Fil d'Ariane"]);
  });

  test('the current page is a disabled link marked as current, and no Tab stop', async () => {
    const page = await mount(`${breadcrumb}<button>After</button>`);
    const current = part(get(page, 'shadcn-breadcrumb-page'), 'page');

    expect(current.getAttribute('aria-current')).toBe('page');
    expect(current.getAttribute('aria-disabled')).toBe('true');
    await press('{Tab}');
    await press('{Tab}');
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');
  });

  test('a link is a real link with its href, target, rel and download', async () => {
    const page = await mount(item(link('Docs', 'href="/docs" target="_blank" rel="noopener" download="a.txt"')));
    const anchor = part<HTMLAnchorElement>(get(page, 'shadcn-breadcrumb-link'), 'link');

    expect(anchor.getAttribute('href')).toBe('/docs');
    expect(anchor.target).toBe('_blank');
    expect(anchor.rel).toBe('noopener');
    expect(anchor.download).toBe('a.txt');
  });

  test('a router can take a link over', async () => {
    const page = await mount(item(link('Docs', 'href="/docs"')));
    const went: string[] = [];
    page.addEventListener('click', (event) => {
      event.preventDefault();
      const anchor = event.composedPath().find((node) => node instanceof HTMLAnchorElement)!;
      went.push(new URL(anchor.href).pathname);
    });
    const before = location.href;

    await click(get(page, 'shadcn-breadcrumb-link'));
    get<BreadcrumbLink>(page, 'shadcn-breadcrumb-link').focus();
    await press('{Enter}');

    expect(went).toEqual(['/docs', '/docs']);
    expect(location.href).toBe(before);
  });

  test('click() on a link follows it', async () => {
    const page = await mount(item(link('Docs', 'href="#followed"')));
    const before = location.hash;

    get<BreadcrumbLink>(page, 'shadcn-breadcrumb-link').click();

    await vi.waitFor(() => expect(location.hash).toBe('#followed'));
    history.replaceState(null, '', before || location.pathname + location.search);
  });

  test('aria-label on a link names it', async () => {
    const page = await mount(item(link('⌂', 'href="#home" aria-label="Home"')));

    expect(await accessibleNames(page, 'link')).toEqual(['Home']);
  });

  test('separators are not read, and the ellipsis says More', async () => {
    const page = await mount(`<shadcn-breadcrumb>${item(link('Home'))}
      <shadcn-breadcrumb-separator>/</shadcn-breadcrumb-separator>
      ${item('<shadcn-breadcrumb-ellipsis></shadcn-breadcrumb-ellipsis>')}</shadcn-breadcrumb>`);
    const hidden = part(get(page, 'shadcn-breadcrumb-separator'), 'separator');
    const label = get(get(page, 'shadcn-breadcrumb-ellipsis').shadowRoot!, '.sr-only');

    expect(hidden.getAttribute('aria-hidden')).toBe('true');
    expect(label.textContent).toBe('More');
    // Read, not seen.
    expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    expect(get(page, 'shadcn-breadcrumb-ellipsis').getBoundingClientRect().width).toBe(20);
  });

  test('the text of the ellipsis can be translated', async () => {
    const page = await mount('<shadcn-breadcrumb-ellipsis label="Plus"></shadcn-breadcrumb-ellipsis>');

    expect(get(get(page, 'shadcn-breadcrumb-ellipsis').shadowRoot!, '.sr-only').textContent).toBe('Plus');
  });

  test('a separator takes the page’s own mark, and its icon is small', async () => {
    const page = await mount(`
      <shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>
      <shadcn-breadcrumb-separator><svg viewBox="0 0 24 24"></svg></shadcn-breadcrumb-separator>`);
    const [own, slotted] = page.querySelectorAll('shadcn-breadcrumb-separator');

    expect(own.shadowRoot!.querySelector('svg')!.getBoundingClientRect().width).toBe(14);
    expect(slotted.querySelector('svg')!.getBoundingClientRect().width).toBe(14);
  });

  test('a separator left at the end is not shown', async () => {
    const page = await mount(`<shadcn-breadcrumb>${item(link('Home'))}${separator}</shadcn-breadcrumb>`);

    expect(get(page, 'shadcn-breadcrumb-separator').getBoundingClientRect().width).toBe(0);
  });

  test('right to left, the trail runs from the right and the chevrons point left', async () => {
    const page = await mount(`<div dir="rtl">${breadcrumb}</div>`);
    const lefts = [...page.querySelectorAll('shadcn-breadcrumb-item')].map((each) => each.getBoundingClientRect().left);
    const chevron = get(page, 'shadcn-breadcrumb-separator').shadowRoot!.querySelector('svg')!;

    expect(lefts).toEqual([...lefts].sort((a, b) => b - a));
    expect(new DOMMatrix(getComputedStyle(chevron).transform).a).toBe(-1);
  });

  test('a long trail wraps inside its container', async () => {
    const long = Array.from({ length: 8 }, (_, index) => item(link(`Section${index}`))).join(separator);
    const page = await mount(`<div style="width: 200px"><shadcn-breadcrumb>${long}</shadcn-breadcrumb></div>`);
    const frame = get(page, 'div');

    expect(frame.scrollWidth).toBeLessThanOrEqual(200);
    expect(frame.getBoundingClientRect().height).toBeGreaterThan(40);
  });

  test('crumbs added, removed and reordered later are in the list', async () => {
    const page = await mount(breadcrumb);
    const list = get(page, 'shadcn-breadcrumb-list');

    list.insertAdjacentHTML('beforeend', `${separator}${item(link('More'))}`);
    list.querySelector('shadcn-breadcrumb-item')!.remove();
    await settle();

    expect((await roles(page)).filter((role) => role === 'listitem')).toHaveLength(4);
  });

  test('a list that comes later replaces the one drawn for it', async () => {
    const page = await mount('<shadcn-breadcrumb></shadcn-breadcrumb>');

    get(page, 'shadcn-breadcrumb').innerHTML = `<shadcn-breadcrumb-list>${trail}</shadcn-breadcrumb-list>`;
    await settle();

    expect((await roles(page)).filter((role) => role === 'list')).toHaveLength(1);
  });

  describe('with a menu in a crumb', () => {
    const menu = (trigger: string) => `
      <shadcn-breadcrumb><shadcn-breadcrumb-list>
        ${item(link('Home'))}${separator}
        ${item(`
          <shadcn-dropdown-menu>
            <shadcn-dropdown-menu-trigger>${trigger}</shadcn-dropdown-menu-trigger>
            <shadcn-dropdown-menu-content>
              <shadcn-dropdown-menu-item>Documentation</shadcn-dropdown-menu-item>
              <shadcn-dropdown-menu-item>Themes</shadcn-dropdown-menu-item>
            </shadcn-dropdown-menu-content>
          </shadcn-dropdown-menu>`)}
        ${separator}${item('<shadcn-breadcrumb-page>Breadcrumb</shadcn-breadcrumb-page>')}
      </shadcn-breadcrumb-list></shadcn-breadcrumb>`;

    test.each([
      ['text', 'Components', 'Components'],
      [
        'the ellipsis',
        `<shadcn-button variant="ghost" size="icon-sm" aria-label="Show hidden pages">
          <shadcn-breadcrumb-ellipsis></shadcn-breadcrumb-ellipsis></shadcn-button>`,
        'Show hidden pages',
      ],
    ])('opens from %s by keyboard and returns focus', async (_kind, markup, name) => {
      const page = await mount(menu(markup));
      const trigger = get(page, 'shadcn-dropdown-menu-trigger');

      expect(await accessibleNames(page, 'button')).toEqual([name]);
      await press('{Tab}');
      await press('{Tab}');
      await press('{Enter}');
      await vi.waitFor(async () => expect(await accessibleNames(page, 'menuitem')).toHaveLength(2));
      await press('{Escape}');

      expect(hasFocusWithin(trigger)).toBe(true);
    });

    test('the crumbs stay in one row, and the list in the page does not grow', async () => {
      const page = await mount(menu('Components'));
      const list = get(page, 'shadcn-breadcrumb-list');
      const before = list.getBoundingClientRect().height;

      await click(get(page, 'shadcn-dropdown-menu-trigger'));

      expect(list.getBoundingClientRect().height).toBe(before);
      expect(before).toBeLessThan(32);
    });

    test('has no axe violations in light or dark', async () => {
      const page = await mount(menu('Components'));

      expect(await axeViolations(page)).toEqual([]);
    });
  });
});
