import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiContext, AiContextOpenChangeDetail, AiContextUsage } from './index.js';

const usage: AiContextUsage = { input: 8420, output: 1260, reasoning: 980, limit: 128000 };

async function render(value: AiContextUsage | undefined = usage, attributes = 'locale="en-US"') {
  const page = await mount(`<div style="padding: 100px"><shadcn-ai-context ${attributes}></shadcn-ai-context></div>`);
  const element = get<AiContext>(page, 'shadcn-ai-context');
  element.usage = value;
  await settle();
  return { page, element };
}

const root = (element: AiContext) => element.shadowRoot!;
const triggerHost = (element: AiContext) => root(element).querySelector('shadcn-button')!;
const surface = (element: AiContext) => part(root(element).querySelector('shadcn-hover-card-content')!, 'content');
const text = (element: Element | null) => element!.textContent!.replace(/\s+/g, ' ').trim();
const rows = (element: AiContext) =>
  [...root(element).querySelectorAll('dl .row')].map((row) => [text(row.querySelector('dt')), text(row.querySelector('dd'))]);
const bar = (element: AiContext) => root(element).querySelector('shadcn-progress');
const isOpen = (element: AiContext) => surface(element).matches(':popover-open');

describe('shadcn-ai-context', () => {
  test('shows the share on the button and the tokens in the card', async () => {
    const { page, element } = await render();

    expect(await accessibleNames(page, 'button')).toEqual(['8% context']);
    expect(triggerHost(element).getBoundingClientRect().height).toBe(28);
    expect(text(root(element).querySelector('.total'))).toBe('10.7K / 128K');
    expect(rows(element)).toEqual([
      ['Input', '8.4K'],
      ['Output', '1.3K'],
      ['Reasoning', '980'],
    ]);
    expect(bar(element)!.value).toBeCloseTo(8.34, 1);
    expect(isOpen(element)).toBe(false);
  });

  test('opens on a press, with a bar named for what it shows', async () => {
    const { page, element } = await render();

    await click(triggerHost(element));
    await vi.waitFor(() => expect(isOpen(element)).toBe(true));

    expect(element.open).toBe(true);
    expect(surface(element).offsetWidth).toBe(256);
    expect(await accessibleNames(page, 'progressbar')).toEqual(['Context used']);

    await press('{Escape}');
    await vi.waitFor(() => expect(isOpen(element)).toBe(false));
  });

  test('says what the user does, can be refused, and says nothing for a script', async () => {
    const { page, element } = await render();
    const heard: AiContextOpenChangeDetail[] = [];
    const hoverCard = vi.fn();
    page.addEventListener('hover-card-open-change', hoverCard);
    page.addEventListener('ai-context-open-change', (event) =>
      heard.push((event as CustomEvent<AiContextOpenChangeDetail>).detail),
    );

    await press('{Tab}');
    await vi.waitFor(() => expect(isOpen(element)).toBe(true));
    await press('{Escape}');
    await vi.waitFor(() => expect(isOpen(element)).toBe(false));
    expect(heard.map((change) => change.open)).toEqual([true, false]);
    expect(hoverCard).not.toHaveBeenCalled();

    element.open = true;
    await vi.waitFor(() => expect(isOpen(element)).toBe(true));
    element.open = false;
    await vi.waitFor(() => expect(isOpen(element)).toBe(false));
    expect(heard).toHaveLength(2);

    page.addEventListener('ai-context-open-change', (event) => event.preventDefault());
    await click(triggerHost(element));
    await settle();
    expect(element.open).toBe(false);
  });

  test('takes new numbers without closing or losing focus', async () => {
    const { element } = await render();
    await press('{Tab}');
    await vi.waitFor(() => expect(isOpen(element)).toBe(true));
    const focused = root(element).querySelector('shadcn-button')!.shadowRoot!.activeElement;

    for (let step = 1; step <= 300; step += 1) element.usage = { ...usage, output: 1260 + step * 100 };
    await settle();

    expect(isOpen(element)).toBe(true);
    expect(root(element).querySelector('shadcn-button')!.shadowRoot!.activeElement).toBe(focused);
    expect(text(triggerHost(element))).toBe('32% context');
  });

  test('shows more used than there is, with a full bar', async () => {
    const { element } = await render({ used: 135000, limit: 128000 });

    expect(text(triggerHost(element))).toBe('105% context');
    expect(bar(element)!.value).toBe(100);
  });

  test('has no share and no bar without a limit', async () => {
    for (const limit of [undefined, 0, -1, Number.NaN]) {
      const { element } = await render({ input: 1500, limit });

      expect(text(triggerHost(element))).toBe('1.5K context');
      expect(text(root(element).querySelector('.total'))).toBe('1.5K');
      expect(bar(element)).toBeNull();
    }
  });

  test('leaves out numbers that are not numbers', async () => {
    const { element } = await render({
      input: Number.NaN,
      output: -5,
      reasoning: '12' as unknown as number,
      cached: 0,
      limit: 100,
    });

    expect(rows(element)).toEqual([['Cached', '0']]);
    expect(text(triggerHost(element))).toBe('0% context');
  });

  test('shows the cost in its currency, small ones too', async () => {
    const { element } = await render({ ...usage, cost: 0.0042 });
    expect(rows(element)[3]!).toEqual(['Total cost', '$0.0042']);

    element.currency = 'EUR';
    element.usage = { ...usage, cost: 12.5 };
    await settle();
    expect(rows(element)[3]!).toEqual(['Total cost', '€12.50']);
  });

  test('writes numbers as the locale does', async () => {
    const { element } = await render({ ...usage, cost: 1.5 }, 'locale="de-DE"');

    expect(text(triggerHost(element))).toMatch(/^8\s?% context$/);
    expect(rows(element)[3]![1]).toContain('1,50');
  });

  test('does not throw on a locale or currency Intl does not know', async () => {
    const { element } = await render({ ...usage, cost: 2 }, 'locale="not a locale" currency="??"');

    expect(rows(element)).toHaveLength(4);
    expect(rows(element)[3]![1]).toContain('??');
    expect(text(triggerHost(element))).toContain('context');
  });

  test('takes every word from attributes, and text stays text', async () => {
    const { element } = await render(
      { ...usage, cached: 1, cost: 1 },
      'label="Kontext" trigger-label="{percent} <b>voll</b>" input-label="Ein" output-label="Aus" reasoning-label="Denken" cached-label="Cache" cost-label="Kosten" used-label="Belegt" locale="en-US"',
    );

    expect(text(triggerHost(element))).toBe('8% <b>voll</b>');
    expect(text(root(element).querySelector('.label'))).toBe('Kontext');
    expect(rows(element).map((row) => row[0])).toEqual(['Ein', 'Aus', 'Denken', 'Cache', 'Kosten']);
    expect(bar(element)!.getAttribute('aria-label')).toBe('Belegt');
  });

  test('shows nothing without usage', async () => {
    const page = await mount('<shadcn-ai-context></shadcn-ai-context>');
    const element = get<AiContext>(page, 'shadcn-ai-context');

    expect(root(element).querySelector('shadcn-button')).toBeNull();
  });

  test('has nothing for axe to report, open and closed', async () => {
    const { page, element } = await render({ ...usage, cost: 1 });
    expect(await axeViolations(page)).toEqual([]);

    element.open = true;
    await vi.waitFor(() => expect(isOpen(element)).toBe(true));
    expect(await axeViolations(page)).toEqual([]);
  });
});
