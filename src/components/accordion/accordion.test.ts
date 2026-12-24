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
import type { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './index.js';

const item = (value: string, attributes = '', body = `Body of ${value}`) => `
  <shadcn-accordion-item value="${value}" ${attributes}>
    <shadcn-accordion-trigger>Title ${value}</shadcn-accordion-trigger>
    <shadcn-accordion-content>${body}</shadcn-accordion-content>
  </shadcn-accordion-item>`;

const accordion = (attributes = '', items = item('a') + item('b') + item('c')) =>
  `<shadcn-accordion ${attributes}>${items}</shadcn-accordion>`;

const legacy = (attributes = '') => `
  <shadcn-accordion ${attributes}>
    <shadcn-accordion-item value="a"><span slot="trigger">Title a</span>Body of a</shadcn-accordion-item>
    <shadcn-accordion-item value="b"><span slot="trigger">Title b</span>Body of b</shadcn-accordion-item>
  </shadcn-accordion>`;

const root = (page: ParentNode) => get<Accordion>(page, 'shadcn-accordion');
const items = (page: ParentNode) => [...page.querySelectorAll<AccordionItem>('shadcn-accordion-item')];
const byValue = (page: ParentNode, value: string) => items(page).find((each) => each.value === value)!;
const trigger = (page: ParentNode, value: string) =>
  get<AccordionTrigger>(byValue(page, value), 'shadcn-accordion-trigger');
const button = (page: ParentNode, value: string) => part<HTMLButtonElement>(trigger(page, value), 'trigger');
const content = (page: ParentNode, value: string) =>
  get<AccordionContent>(byValue(page, value), 'shadcn-accordion-content');
const panel = (page: ParentNode, value: string) => part(content(page, value), 'panel');
const open = (page: ParentNode) => items(page).filter((each) => each.open).map((each) => each.value);
const focused = () => {
  const host = (deepActiveElement()?.getRootNode() as ShadowRoot | undefined)?.host;
  return host?.textContent?.trim();
};

async function still(page: ParentNode): Promise<void> {
  await settle();
  await vi.waitFor(() => {
    for (const element of page.querySelectorAll('shadcn-accordion-content')) {
      expect(part(element, 'panel').getAnimations()).toHaveLength(0);
      expect(part(element, 'panel').hasAttribute('data-animating')).toBe(false);
    }
  });
}

function heard(page: Element) {
  const events: [string, unknown][] = [];
  for (const name of ['accordion-value-change', 'accordion-change']) {
    page.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail]));
  }
  return events;
}

describe('shadcn-accordion', () => {
  test('a single one holds at most one open item', async () => {
    const page = await mount(accordion());
    expect(open(page)).toEqual([]);

    await click(button(page, 'a'));
    await click(button(page, 'b'));
    await still(page);

    expect(open(page)).toEqual(['b']);
    expect(root(page).value).toBe('b');
    expect(panel(page, 'a').hasAttribute('hidden')).toBe(true);
    expect(panel(page, 'b').getBoundingClientRect().height).toBeGreaterThan(10);
  });

  test('the open item of a single one stays open unless it is collapsible', async () => {
    const page = await mount(accordion('value="a"'));
    const events = heard(page);

    button(page, 'a').focus();
    await press('{Enter}');

    expect(open(page)).toEqual(['a']);
    expect(events).toEqual([]);
    expect(button(page, 'a').getAttribute('aria-disabled')).toBe('true');
    expect(button(page, 'b').getAttribute('aria-disabled')).toBe('false');

    root(page).collapsible = true;
    await settle();
    expect(button(page, 'a').getAttribute('aria-disabled')).toBe('false');
    await click(button(page, 'a'));
    expect(open(page)).toEqual([]);
    expect(root(page).value).toBe('');
  });

  test('a multiple one holds any number', async () => {
    const page = await mount(accordion('type="multiple" value="a"'));

    await click(button(page, 'c'));
    expect(open(page)).toEqual(['a', 'c']);
    expect(root(page).values).toEqual(['a', 'c']);

    await click(button(page, 'a'));
    expect(open(page)).toEqual(['c']);
  });

  test('a press fires accordion-value-change first and accordion-change after', async () => {
    const page = await mount(accordion('type="multiple" value="a"'));
    const events = heard(page);
    const during: string[] = [];
    page.addEventListener('accordion-value-change', () => during.push(root(page).value));

    await click(button(page, 'b'));

    expect(during).toEqual(['a']);
    expect(events).toEqual([
      ['accordion-value-change', { value: 'a,b', values: ['a', 'b'] }],
      ['accordion-change', { value: 'a,b' }],
    ]);
  });

  test('preventDefault keeps things as they are', async () => {
    const page = await mount(accordion('value="a"'));
    const events = heard(page);
    page.addEventListener('accordion-value-change', (event) => event.preventDefault());

    await click(button(page, 'b'));

    expect(open(page)).toEqual(['a']);
    expect(events.map(([name]) => name)).toEqual(['accordion-value-change']);
  });

  test('a script setting value, values or open fires nothing', async () => {
    const page = await mount(accordion('type="multiple"'));
    const events = heard(page);

    root(page).value = 'b';
    await settle();
    expect(open(page)).toEqual(['b']);
    root(page).values = ['a', 'c'];
    await settle();
    expect(open(page)).toEqual(['a', 'c']);
    byValue(page, 'b').open = true;
    await settle();
    expect(root(page).value).toBe('a,c,b');
    byValue(page, 'a').open = false;
    await settle();
    expect(root(page).value).toBe('c,b');
    expect(events).toEqual([]);
  });

  test('items marked open are the value where the accordion has none', async () => {
    const page = await mount(accordion('', item('a') + item('b', 'open') + item('c', 'open')));

    expect(open(page)).toEqual(['b']);
    expect(root(page).value).toBe('b');
    await click(button(page, 'a'));
    expect(open(page)).toEqual(['a']);
  });

  test('items without a value work', async () => {
    const page = await mount(`
      <shadcn-accordion>
        <shadcn-accordion-item><shadcn-accordion-trigger>One</shadcn-accordion-trigger><shadcn-accordion-content>1</shadcn-accordion-content></shadcn-accordion-item>
        <shadcn-accordion-item><shadcn-accordion-trigger>Two</shadcn-accordion-trigger><shadcn-accordion-content>2</shadcn-accordion-content></shadcn-accordion-item>
      </shadcn-accordion>`);
    const buttons = [...page.querySelectorAll('shadcn-accordion-trigger')].map((each) => part(each, 'trigger'));

    await click(buttons[0]);
    await click(buttons[1]);

    expect(items(page).map((each) => each.open)).toEqual([false, true]);
  });

  test('each trigger is a button in a heading, level 3 unless the page says', async () => {
    const page = await mount(accordion('value="a"'));
    const headings = async () =>
      (await accessibleNodes(page)).filter((node) => node.role === 'heading').map((node) => [node.name, node.level]);

    expect(await headings()).toEqual([
      ['Title a', 3],
      ['Title b', 3],
      ['Title c', 3],
    ]);
    expect(await accessibleNames(page, 'button')).toEqual(['Title a', 'Title b', 'Title c']);

    root(page).headingLevel = 2;
    await settle();
    expect((await headings()).map(([, level]) => level)).toEqual([2, 2, 2]);
  });

  test('the open body is a region named by its trigger; closed ones are not in the tree', async () => {
    const page = await mount(accordion('value="b"', item('a') + item('b', '', '<a href="#x">Link in b</a>')));

    expect(await accessibleNames(page, 'region')).toEqual(['Title b']);
    expect(await accessibleNames(page, 'link')).toEqual(['Link in b']);
    if ('ariaControlsElements' in Element.prototype) {
      expect(button(page, 'b').ariaControlsElements).toEqual([content(page, 'b')]);
      expect(button(page, 'a').ariaControlsElements ?? []).toEqual([]);
    }
    const buttons = (await accessibleNodes(page)).filter((node) => node.role === 'button');
    // Only Chromium says that something is not expanded; the others leave it out.
    const expanded = buttons.map((node) => node.expanded ?? false);
    expect(expanded).toEqual([false, true]);

    root(page).value = '';
    await still(page);
    expect(await accessibleNames(page, 'region')).toEqual([]);
    expect(await accessibleNames(page, 'link')).toEqual([]);
  });

  test('aria-label on the trigger names the button', async () => {
    const page = await mount(`
      <shadcn-accordion>
        <shadcn-accordion-item><shadcn-accordion-trigger aria-label="Shipping costs">?</shadcn-accordion-trigger></shadcn-accordion-item>
      </shadcn-accordion>`);

    expect(await accessibleNames(page, 'button')).toEqual(['Shipping costs']);
  });

  test('closed content is out of the Tab order', async () => {
    const page = await mount(`${accordion('', item('a', '', '<a href="#x">Inside</a>') + item('b'))}<button>After</button>`);

    await press('{Tab}');
    expect(focused()).toBe('Title a');
    await press('{Tab}');
    expect(focused()).toBe('Title b');
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');

    root(page).value = 'a';
    await still(page);
    await press('{Shift>}{Tab}{/Shift}');
    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()?.textContent).toBe('Inside');
  });

  test('Enter and Space toggle, arrows, Home and End move between headings', async () => {
    const page = await mount(accordion('type="multiple"', item('a') + item('b', 'disabled') + item('c') + item('d')));

    await press('{Tab}');
    await press('{Enter}');
    expect(open(page)).toEqual(['a']);
    await press(' ');
    expect(open(page)).toEqual([]);

    await press('{ArrowDown}');
    expect(focused()).toBe('Title c');
    await press('{End}');
    expect(focused()).toBe('Title d');
    await press('{ArrowDown}');
    expect(focused()).toBe('Title a');
    await press('{ArrowUp}');
    expect(focused()).toBe('Title d');
    await press('{Home}');
    expect(focused()).toBe('Title a');
  });

  test('a disabled item does not open, by press or by find in page', async () => {
    const page = await mount(accordion('', item('a', 'disabled')));
    const events = heard(page);

    expect(button(page, 'a').disabled).toBe(true);
    expect(panel(page, 'a').getAttribute('hidden')).toBe('');
    button(page, 'a').click();
    await settle();

    expect(open(page)).toEqual([]);
    expect(events).toEqual([]);
  });

  test('a disabled accordion disables every item, and enabling it brings them back', async () => {
    const page = await mount(accordion('disabled'));
    const disabled = () => ['a', 'b', 'c'].map((value) => button(page, value).disabled);

    expect(disabled()).toEqual([true, true, true]);
    expect(byValue(page, 'a').hasAttribute('data-disabled')).toBe(true);

    root(page).disabled = false;
    await settle();
    expect(disabled()).toEqual([false, false, false]);
  });

  test('find in page opens the item that holds the match', async () => {
    const page = await mount(accordion('value="a"'));
    const events = heard(page);

    panel(page, 'b').dispatchEvent(new Event('beforematch', { bubbles: true }));
    panel(page, 'b').removeAttribute('hidden');
    await still(page);

    expect(open(page)).toEqual(['b']);
    expect(events[0]).toEqual(['accordion-value-change', { value: 'b', values: ['b'] }]);
  });

  test('content that grows while open is not cut off', async () => {
    const page = await mount(accordion('value="a"', item('a', '', '<div style="height: 40px"></div>')));
    const before = panel(page, 'a').getBoundingClientRect().height;

    content(page, 'a').append(Object.assign(document.createElement('div'), { style: 'height: 1200px' }));
    await settle();

    expect(panel(page, 'a').getBoundingClientRect().height).toBe(before + 1200);
  });

  test('items added, removed and reordered later keep working', async () => {
    const page = await mount(accordion('value="d"', item('a') + item('b')));

    root(page).insertAdjacentHTML('beforeend', item('d'));
    await still(page);
    expect(open(page)).toEqual(['d']);
    expect(panel(page, 'd').getBoundingClientRect().height).toBeGreaterThan(10);

    root(page).prepend(byValue(page, 'd'));
    await still(page);
    expect(open(page)).toEqual(['d']);
    button(page, 'd').focus();
    await press('{ArrowDown}');
    expect(focused()).toBe('Title a');

    byValue(page, 'a').remove();
    await settle();
    await click(button(page, 'b'));
    await still(page);
    expect(open(page)).toEqual(['b']);
  });

  test('nested accordions keep to themselves', async () => {
    const inner = accordion('id="inner"', item('x') + item('y'));
    const page = await mount(accordion('id="outer" value="a"', item('a', '', inner) + item('b')));
    const outer = get<Accordion>(page, '#outer');
    const nested = get<Accordion>(page, '#inner');

    await click(button(page, 'x'));
    await still(page);
    expect([outer.value, nested.value]).toEqual(['a', 'x']);

    await press('{ArrowDown}');
    expect(focused()).toBe('Title y');
    await press('{ArrowDown}');
    expect(focused()).toBe('Title x');
  });

  test('closing it around the focus returns focus to its trigger', async () => {
    const page = await mount(accordion('value="a"', item('a', '', '<a href="#x">Inside</a>') + item('b')));
    get(page, 'a').focus();

    root(page).value = 'b';
    await still(page);

    expect(focused()).toBe('Title a');
  });

  test('data attributes follow the state', async () => {
    const page = await mount(accordion('value="a"'));
    const states = (value: string) =>
      [byValue(page, value), trigger(page, value), content(page, value)].map((element) => element.dataset.state);

    expect(states('a')).toEqual(['open', 'open', 'open']);
    expect(states('b')).toEqual(['closed', 'closed', 'closed']);
    expect(trigger(page, 'a').hasAttribute('data-panel-open')).toBe(true);
    expect(root(page).dataset.orientation).toBe('vertical');
  });

  test('a line separates the items, with none after the last', async () => {
    const page = await mount(accordion());
    const widths = items(page).map((each) => getComputedStyle(part(each, 'accordion-item')).borderBottomWidth);

    expect(widths).toEqual(['1px', '1px', '0px']);
  });

  test('the chevron points down when closed and up when open', async () => {
    const page = await mount(accordion('value="a"'));
    const path = (value: string) => part(trigger(page, value), 'icon').querySelector('path')!.getAttribute('d');

    expect(path('a')).toBe('m18 15-6-6-6 6');
    expect(path('b')).toBe('m6 9 6 6 6-6');
  });

  test('works right to left: the chevron is at the left end', async () => {
    const page = await mount(`<div dir="rtl">${accordion()}</div>`);
    const icon = part(trigger(page, 'a'), 'icon').getBoundingClientRect();
    const box = button(page, 'a').getBoundingClientRect();

    expect(icon.left - box.left).toBeLessThan(box.right - icon.right);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(accordion('value="a"', item('a') + item('b') + item('c', 'disabled')));

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-accordion with slot="trigger", as in 0.2.1', () => {
  const host = (page: ParentNode, value: string) => byValue(page, value).shadowRoot!;
  const inner = (page: ParentNode, value: string) =>
    part<HTMLButtonElement>(host(page, value).querySelector('shadcn-accordion-trigger')!, 'trigger');

  test('still opens, closes and fires its events', async () => {
    const page = await mount(legacy('collapsible'));
    const events = heard(page);

    await click(inner(page, 'a'));
    expect(open(page)).toEqual(['a']);
    await click(inner(page, 'b'));
    expect(open(page)).toEqual(['b']);
    await click(inner(page, 'b'));
    expect(open(page)).toEqual([]);
    expect(events.filter(([name]) => name === 'accordion-change')).toHaveLength(3);
  });

  test('has the same names, keys and regions', async () => {
    const page = await mount(legacy('value="a"'));

    expect(await accessibleNames(page, 'button')).toEqual(['Title a', 'Title b']);
    expect(await accessibleNames(page, 'heading')).toEqual(['Title a', 'Title b']);
    expect(await accessibleNames(page, 'region')).toEqual(['Title a']);
    await press('{Tab}');
    await press('{ArrowDown}');
    await press('{Enter}');
    expect(open(page)).toEqual(['b']);
  });

  test('keeps the parts pages styled', async () => {
    const page = await mount(`
      <style>
        #styled::part(accordion-trigger) { letter-spacing: 3px }
        #styled::part(accordion-content) { padding-inline: 7px }
      </style>
      <shadcn-accordion><shadcn-accordion-item id="styled" value="a"><span slot="trigger">T</span>Body</shadcn-accordion-item></shadcn-accordion>`);
    const shadow = get(page, '#styled').shadowRoot!;
    const trigger = part(shadow.querySelector('shadcn-accordion-trigger')!, 'trigger');
    const body = part(shadow.querySelector('shadcn-accordion-content')!, 'content');

    expect(getComputedStyle(trigger).letterSpacing).toBe('3px');
    expect(getComputedStyle(body).paddingLeft).toBe('7px');
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(legacy('value="a"'));

    expect(await axeViolations(page)).toEqual([]);
  });
});
