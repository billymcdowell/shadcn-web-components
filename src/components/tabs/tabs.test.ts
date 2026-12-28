import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { Tabs, TabsContent, TabsList, TabsTrigger } from './index.js';

const tab = (value: string, attributes = '') =>
  `<shadcn-tabs-trigger value="${value}" ${attributes}>Tab ${value}</shadcn-tabs-trigger>`;
const content = (value: string, body = `Panel ${value}`) =>
  `<shadcn-tabs-content value="${value}">${body}</shadcn-tabs-content>`;

const tabs = (attributes = '', values = ['a', 'b', 'c'], list = '') => `
  <shadcn-tabs ${attributes}>
    <shadcn-tabs-list ${list} aria-label="Sections">${values.map((value) => tab(value)).join('')}</shadcn-tabs-list>
    ${values.map((value) => content(value)).join('')}
  </shadcn-tabs>`;

const root = (page: ParentNode) => get<Tabs>(page, 'shadcn-tabs');
const list = (page: ParentNode) => get<TabsList>(page, 'shadcn-tabs-list');
const trigger = (page: ParentNode, value: string) => get<TabsTrigger>(page, `shadcn-tabs-trigger[value="${value}"]`);
const button = (page: ParentNode, value: string) => part<HTMLButtonElement>(trigger(page, value), 'trigger');
const panelHost = (page: ParentNode, value: string) => get<TabsContent>(page, `shadcn-tabs-content[value="${value}"]`);
const panel = (page: ParentNode, value: string) => part(panelHost(page, value), 'content');
const shown = (page: ParentNode) =>
  [...page.querySelectorAll('shadcn-tabs-content')]
    .filter((each) => each.checkVisibility() || each.getBoundingClientRect().height > 0)
    .map((each) => each.getAttribute('value'));
const focused = () =>
  (deepActiveElement()?.getRootNode() as ShadowRoot | undefined)?.host.getAttribute('value') ?? null;
const stops = (page: ParentNode) =>
  [...page.querySelectorAll<TabsTrigger>('shadcn-tabs-trigger')]
    .filter((each) => part<HTMLButtonElement>(each, 'trigger').tabIndex === 0)
    .map((each) => each.value);

function heard(page: Element) {
  const events: [string, unknown][] = [];
  for (const name of ['tabs-value-change', 'tabs-change', 'tab-select']) {
    page.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe('shadcn-tabs', () => {
  test('shows the panel of the selected tab, the first one when none is named', async () => {
    const page = await mount(tabs());

    expect(root(page).value).toBe('a');
    expect(shown(page)).toEqual(['a']);

    await click(button(page, 'c'));

    expect(root(page).value).toBe('c');
    expect(shown(page)).toEqual(['c']);
  });

  test('takes no room for the panels that are not shown', async () => {
    const page = await mount(tabs('value="a"'));
    const one = await mount(tabs('value="a"', ['a']));

    expect(root(page).getBoundingClientRect().height).toBe(root(one).getBoundingClientRect().height);
  });

  test('names the list, the tabs and the panel, and links them', async () => {
    const page = await mount(tabs('value="b"'));
    const nodes = await accessibleNodes(page);

    expect(nodes.filter((node) => node.role === 'tablist').map((node) => node.name)).toEqual(['Sections']);
    expect(nodes.filter((node) => node.role === 'tab').map((node) => [node.name, node.selected ?? false])).toEqual([
      ['Tab a', false],
      ['Tab b', true],
      ['Tab c', false],
    ]);
    expect(await accessibleNames(page, 'tabpanel')).toEqual(['Tab b']);
    if ('ariaControlsElements' in Element.prototype) {
      expect(button(page, 'b').ariaControlsElements).toEqual([panelHost(page, 'b')]);
    }
  });

  test('an icon-only tab is named by its aria-label', async () => {
    const page = await mount(`
      <shadcn-tabs>
        <shadcn-tabs-list aria-label="View">
          <shadcn-tabs-trigger value="list" aria-label="List"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></shadcn-tabs-trigger>
        </shadcn-tabs-list>
        <shadcn-tabs-content value="list">Rows</shadcn-tabs-content>
      </shadcn-tabs>`);

    expect(await accessibleNames(page, 'tab')).toEqual(['List']);
    expect(await accessibleNames(page, 'tabpanel')).toEqual(['List']);
    expect(get(page, 'svg').getBoundingClientRect().width).toBe(16);
  });

  test('a press fires tabs-value-change first, then the deprecated events', async () => {
    const page = await mount(tabs());
    const during: string[] = [];
    page.addEventListener('tabs-value-change', () => during.push(root(page).value));
    const events = heard(page);

    await click(button(page, 'b'));

    expect(during).toEqual(['a']);
    expect(events).toEqual([
      ['tab-select', { value: 'b' }],
      ['tabs-value-change', { value: 'b' }],
      ['tabs-change', { value: 'b' }],
    ]);
  });

  test('preventDefault keeps the selection', async () => {
    const page = await mount(tabs());
    page.addEventListener('tabs-value-change', (event) => event.preventDefault());
    const events = heard(page);

    await click(button(page, 'b'));

    expect(root(page).value).toBe('a');
    expect(shown(page)).toEqual(['a']);
    expect(events.map(([name]) => name)).not.toContain('tabs-change');
  });

  test('a script setting value fires nothing', async () => {
    const page = await mount(tabs());
    const events = heard(page);

    root(page).value = 'c';
    await settle();

    expect(shown(page)).toEqual(['c']);
    expect(stops(page)).toEqual(['c']);
    expect(events).toEqual([]);
  });

  test('click() and select() on a tab act as a press', async () => {
    const page = await mount(tabs());
    const events = heard(page);

    trigger(page, 'b').click();
    await settle();
    trigger(page, 'c').select();
    await settle();

    expect(root(page).value).toBe('c');
    expect(events.filter(([name]) => name === 'tabs-value-change')).toHaveLength(2);
  });

  test('is one Tab stop, followed by the panel when nothing in it takes focus', async () => {
    const page = await mount(`<button>Before</button>${tabs('value="b"')}<button>After</button>`);
    get(page, 'button').focus();

    await press('{Tab}');
    expect(focused()).toBe('b');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(panel(page, 'b'));
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');
  });

  test('a panel with something to focus is not a stop itself', async () => {
    const page = await mount(`
      <shadcn-tabs>
        <shadcn-tabs-list aria-label="Sections">${tab('a')}</shadcn-tabs-list>
        ${content('a', '<a href="#x">Inside</a>')}
      </shadcn-tabs>`);

    expect(panel(page, 'a').hasAttribute('tabindex')).toBe(false);
    get(page, 'a').remove();
    await vi.waitFor(() => expect(panel(page, 'a').getAttribute('tabindex')).toBe('0'));
    panelHost(page, 'a').insertAdjacentHTML('beforeend', '<input aria-label="Name">');
    await vi.waitFor(() => expect(panel(page, 'a').hasAttribute('tabindex')).toBe(false));
  });

  test('arrows, Home and End move and select', async () => {
    const page = await mount(tabs());
    button(page, 'a').focus();

    await press('{ArrowRight}');
    expect([focused(), root(page).value]).toEqual(['b', 'b']);
    await press('{End}');
    expect([focused(), root(page).value]).toEqual(['c', 'c']);
    await press('{ArrowRight}');
    expect(root(page).value).toBe('a');
    await press('{ArrowLeft}');
    expect(root(page).value).toBe('c');
    await press('{Home}');
    expect(root(page).value).toBe('a');
    await press('{ArrowDown}');
    expect([focused(), root(page).value]).toEqual(['a', 'a']);
  });

  test('a vertical list moves with up and down', async () => {
    const page = await mount(tabs('orientation="vertical"'));
    button(page, 'a').focus();

    await press('{ArrowRight}');
    expect(root(page).value).toBe('a');
    await press('{ArrowDown}');
    expect(root(page).value).toBe('b');
    await press('{ArrowUp}');
    expect(root(page).value).toBe('a');
    const nodes = list(page).shadowRoot!.querySelector('[role="tablist"]')!;
    expect(nodes.getAttribute('aria-orientation')).toBe('vertical');
  });

  test('right to left, the arrows follow what is seen', async () => {
    const page = await mount(`<div dir="rtl">${tabs()}</div>`);
    expect(button(page, 'a').getBoundingClientRect().left).toBeGreaterThan(button(page, 'b').getBoundingClientRect().left);
    button(page, 'a').focus();

    await press('{ArrowLeft}');
    expect(root(page).value).toBe('b');
    await press('{ArrowRight}');
    expect(root(page).value).toBe('a');
  });

  test('with manual activation, focus moves and Enter or Space selects', async () => {
    const page = await mount(`<button>Before</button>${tabs('activation-mode="manual"')}`);
    button(page, 'a').focus();

    await press('{ArrowRight}');
    expect([focused(), root(page).value]).toEqual(['b', 'a']);
    expect(stops(page)).toEqual(['b']);
    await press('{Enter}');
    expect(root(page).value).toBe('b');
    await press('{ArrowRight}');
    await press(' ');
    expect(root(page).value).toBe('c');

    await press('{ArrowLeft}');
    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()?.textContent).toBe('Before');
    expect(stops(page)).toEqual(['c']);
  });

  test('disabled tabs are passed over and do not select', async () => {
    const page = await mount(`
      <shadcn-tabs>
        <shadcn-tabs-list aria-label="Sections">${tab('a', 'disabled')}${tab('b')}${tab('c', 'disabled')}${tab('d')}</shadcn-tabs-list>
      </shadcn-tabs>`);

    expect(root(page).value).toBe('b');
    button(page, 'b').focus();
    await press('{ArrowRight}');
    expect(focused()).toBe('d');
    await press('{ArrowRight}');
    expect(focused()).toBe('b');
    button(page, 'c').click();
    expect(root(page).value).toBe('b');
  });

  test('tabs added, removed and reordered later keep working', async () => {
    const page = await mount(tabs('value="b"'));
    const bar = list(page);

    bar.insertAdjacentHTML('afterbegin', tab('z'));
    root(page).insertAdjacentHTML('beforeend', content('z'));
    await settle();
    expect(shown(page)).toEqual(['b']);
    button(page, 'b').focus();
    await press('{Home}');
    expect(shown(page)).toEqual(['z']);

    bar.append(trigger(page, 'z'));
    await settle();
    button(page, 'z').focus();
    await press('{ArrowRight}');
    expect(root(page).value).toBe('a');

    trigger(page, 'a').remove();
    await settle();
    expect(root(page).value).toBe('b');
    expect(stops(page)).toEqual(['b']);
  });

  test('a value that names a tab yet to come waits for it', async () => {
    const page = await mount(tabs('value="d"'));
    expect(shown(page)).toEqual([]);
    expect(stops(page)).toEqual(['a']);

    list(page).insertAdjacentHTML('beforeend', tab('d'));
    root(page).insertAdjacentHTML('beforeend', content('d'));
    await settle();

    expect(shown(page)).toEqual(['d']);
    expect(stops(page)).toEqual(['d']);
  });

  test('nested tabs keep to themselves', async () => {
    const page = await mount(`
      <shadcn-tabs id="outer">
        <shadcn-tabs-list aria-label="Outer">${tab('a')}${tab('b')}</shadcn-tabs-list>
        ${content('a', tabs('id="inner"', ['x', 'y']))}
        ${content('b')}
      </shadcn-tabs>`);
    const outer = get<Tabs>(page, '#outer');
    const inner = get<Tabs>(page, '#inner');
    const heardBy: string[] = [];
    outer.addEventListener('tabs-value-change', (event) => heardBy.push((event.target as Element).id));

    await click(button(page, 'y'));
    expect([outer.value, inner.value]).toEqual(['a', 'y']);
    expect(heardBy).toEqual(['inner']);
    await press('{ArrowLeft}');
    expect([outer.value, inner.value]).toEqual(['a', 'x']);
  });

  test('a panel with a template is filled when first shown, and only then', async () => {
    const page = await mount(`
      <shadcn-tabs>
        <shadcn-tabs-list aria-label="Sections">${tab('a')}${tab('b')}</shadcn-tabs-list>
        ${content('a')}
        ${content('b', '<template><input aria-label="Late"></template>')}
      </shadcn-tabs>`);
    expect(panelHost(page, 'b').querySelector('input')).toBeNull();

    await click(button(page, 'b'));
    const input = panelHost(page, 'b').querySelector('input')!;
    expect(input.checkVisibility()).toBe(true);
    input.value = 'kept';
    await click(button(page, 'a'));
    await click(button(page, 'b'));

    expect(panelHost(page, 'b').querySelectorAll('input')).toHaveLength(1);
    expect(panelHost(page, 'b').querySelector('input')!.value).toBe('kept');
  });

  test('the list is as wide as its tabs, and the line variant has no background', async () => {
    const page = await mount(`<div style="width: 600px">${tabs()}${tabs('', ['a', 'b'], 'variant="line"')}</div>`);
    const [plain, line] = [...page.querySelectorAll('shadcn-tabs-list')].map((each) => part(each, 'list'));

    expect(plain.getBoundingClientRect().width).toBeLessThan(300);
    expect(plain.getBoundingClientRect().height).toBe(32);
    expect(getComputedStyle(plain).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(line).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });

  test.each(['horizontal', 'vertical'])('the line variant underlines the selected tab, %s', async (orientation) => {
    const page = await mount(tabs(`orientation="${orientation}"`, ['a', 'b'], 'variant="line"'));
    const after = (value: string) => getComputedStyle(button(page, value), '::after');

    await vi.waitFor(() => expect(after('a').opacity).toBe('1'));
    expect(after('b').opacity).toBe('0');
    expect(parseFloat(orientation === 'horizontal' ? after('a').height : after('a').width)).toBe(2);
  });

  test('a list that does not fit starts with the selected tab in view', async () => {
    const values = Array.from({ length: 12 }, (_, index) => `n${index}`);
    const page = await mount(`<div style="width: 240px; overflow: hidden">${tabs('value="n11"', values)}</div>`);
    const frame = get(page, 'div').getBoundingClientRect();

    await vi.waitFor(() => expect(button(page, 'n11').getBoundingClientRect().right).toBeLessThanOrEqual(frame.right + 1));
  });

  test('a list that does not fit scrolls, and the focused tab comes into view', async () => {
    const values = Array.from({ length: 12 }, (_, index) => `n${index}`);
    const page = await mount(`<div style="width: 240px; overflow: hidden">${tabs('', values)}</div>`);
    const frame = get(page, 'div').getBoundingClientRect();
    const inside = (value: string) => {
      const box = button(page, value).getBoundingClientRect();
      return box.left >= frame.left - 1 && box.right <= frame.right + 1;
    };
    expect(root(page).scrollWidth).toBeLessThanOrEqual(240);
    expect(inside('n11')).toBe(false);

    button(page, 'n0').focus();
    await press('{End}');
    await vi.waitFor(() => expect(inside('n11')).toBe(true));
    await press('{Home}');
    await vi.waitFor(() => expect(inside('n0')).toBe(true));

    root(page).value = 'n8';
    await settle();
    await vi.waitFor(() => expect(inside('n8')).toBe(true));
  });

  test('vertical puts the list beside the panel, stacked', async () => {
    const page = await mount(tabs('orientation="vertical"'));
    const a = button(page, 'a').getBoundingClientRect();
    const b = button(page, 'b').getBoundingClientRect();

    expect(b.top).toBeGreaterThanOrEqual(a.bottom);
    expect(b.width).toBe(a.width);
    expect(panel(page, 'a').getBoundingClientRect().left).toBeGreaterThan(a.right);
  });

  test('data attributes say what is selected and which way it moved', async () => {
    const page = await mount(tabs());
    expect(root(page).dataset.orientation).toBe('horizontal');
    expect(trigger(page, 'a').hasAttribute('data-active')).toBe(true);
    expect(root(page).dataset.activationDirection).toBe('none');

    await click(button(page, 'b'));
    expect(trigger(page, 'a').hasAttribute('data-active')).toBe(false);
    expect(trigger(page, 'b').hasAttribute('data-active')).toBe(true);
    expect(root(page).dataset.activationDirection).toBe('right');

    await click(button(page, 'a'));
    expect(root(page).dataset.activationDirection).toBe('left');
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(`
      ${tabs()}
      ${tabs('orientation="vertical"', ['a', 'b'], 'variant="line"')}
      <shadcn-tabs>
        <shadcn-tabs-list aria-label="More">${tab('a')}${tab('b', 'disabled')}</shadcn-tabs-list>
        ${content('a')}${content('b')}
      </shadcn-tabs>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
