import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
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
import type { AiSuggestion, AiSuggestionSelectDetail } from './index.js';

const prompts = ['Add a dark mode toggle', 'Fix the failing build', 'Write tests for the form', 'Add a loading state'];
const row = (attributes = '', width = 300) =>
  `<div style="width: ${width}px"><shadcn-ai-suggestion-group ${attributes}>${prompts
    .map((prompt) => `<shadcn-ai-suggestion>${prompt}</shadcn-ai-suggestion>`)
    .join('')}</shadcn-ai-suggestion-group></div>`;

const group = (page: ParentNode) => get(page, 'shadcn-ai-suggestion-group');
const scroller = (page: ParentNode) => part(group(page), 'group');
const items = (page: ParentNode) => [...page.querySelectorAll<AiSuggestion>('shadcn-ai-suggestion')];
const button = (host: Element) => part(get(host.shadowRoot!, 'shadcn-button'), 'button');
const box = (element: Element) => element.getBoundingClientRect();

const sent = (page: Element) => {
  const heard: string[] = [];
  page.addEventListener('ai-suggestion-select', (event) =>
    heard.push((event as CustomEvent<AiSuggestionSelectDetail>).detail.value),
  );
  return heard;
};

describe('shadcn-ai-suggestion', () => {
  test('is a small outline button that keeps its label on one line', async () => {
    const page = await mount(row());

    expect(box(button(items(page)[0])).height).toBe(28);
    expect(getComputedStyle(button(items(page)[0])).borderTopWidth).toBe('1px');
    expect(box(items(page)[1]).left - box(items(page)[0]).right).toBe(8);
  });

  test('sends its text, or its value, when pressed or chosen with a key', async () => {
    const page = await mount(row());
    items(page)[1].value = 'Fix the build and say why';
    const heard = sent(page);

    await click(items(page)[0]);
    await press('{Tab}{Enter}');
    await press(' ');

    expect(heard).toEqual(['Add a dark mode toggle', 'Fix the build and say why', 'Fix the build and say why']);
  });

  test('sends nothing when disabled', async () => {
    const page = await mount(row());
    const [first] = items(page);
    first.disabled = true;
    const heard = sent(page);
    await settle();

    first.click();
    await settle();

    expect(button(first).hasAttribute('disabled')).toBe(true);
    expect(heard).toEqual([]);
  });

  test('scrolls sideways without moving the row, to the one in focus', async () => {
    const page = await mount(row());
    const element = scroller(page);
    expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
    expect(box(items(page)[0]).left).toBeCloseTo(box(group(page)).left, 0);
    expect(box(group(page)).height).toBe(28);

    for (let step = 0; step < 4; step += 1) await press('{Tab}');

    expect(deepActiveElement()).toBe(button(items(page)[3]));
    expect(element.scrollLeft).toBeGreaterThan(0);
    expect(box(items(page)[3]).right).toBeLessThanOrEqual(box(group(page)).right + 1);
  });

  test('starts from the right and scrolls left, right to left', async () => {
    const page = await mount(`<div dir="rtl">${row()}</div>`);

    expect(box(items(page)[0]).right).toBeCloseTo(box(group(page)).right, 0);
    for (let step = 0; step < 4; step += 1) await press('{Tab}');
    expect(scroller(page).scrollLeft).toBeLessThan(0);
  });

  test('is a named group of buttons', async () => {
    const page = await mount(row());
    expect(await accessibleNames(page, 'group')).toEqual(['Suggestions']);
    expect(await accessibleNames(page, 'button')).toEqual(prompts);
  });

  test('takes another name from the page', async () => {
    const page = await mount(row('aria-label="Ideas"'));
    expect(await accessibleNames(page, 'group')).toEqual(['Ideas']);

    const other = await mount(row('label="Vorschläge"'));
    expect(await accessibleNames(other, 'group')).toEqual(['Vorschläge']);
  });

  test('keeps untrusted text as text', async () => {
    const page = await mount('<shadcn-ai-suggestion></shadcn-ai-suggestion>');
    const [item] = items(page);
    item.textContent = '<img src=x onerror=alert(1)>';
    const heard = sent(page);
    await settle();

    await click(item);

    expect(item.querySelector('img')).toBeNull();
    expect(heard).toEqual(['<img src=x onerror=alert(1)>']);
  });

  test('has nothing for axe to report, in light and dark', async () => {
    const page = await mount(row('', 700));

    expect(await axeViolations(page)).toEqual([]);
  });

  test('stays usable inside a parent that clips', async () => {
    const page = await mount(`<div style="overflow: hidden">${row()}</div>`);
    const heard = sent(page);

    await click(items(page)[0]);
    await vi.waitFor(() => expect(heard).toHaveLength(1));
  });
});
