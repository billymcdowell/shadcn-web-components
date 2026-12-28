import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  deepActiveElement,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiSource, AiSources } from './index.js';

const sources: AiSource[] = [
  { url: 'https://example.com/a', title: 'First page' },
  { url: 'https://example.org/b' },
];

async function render(attributes = '', data: AiSource[] = sources) {
  const page = await mount(`<div style="width: 360px"><shadcn-ai-sources ${attributes}></shadcn-ai-sources></div>`);
  const host = get<AiSources>(page, 'shadcn-ai-sources');
  host.sources = data;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const title = (host: Element) => own(host).querySelector('shadcn-trace-line[part="line"] shadcn-trace-title')!;
const links = (host: Element) => [...own(host).querySelectorAll('a')];
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => own(host).querySelector('[role="status"]')!.textContent!.trim();

describe('sources', () => {
  test('says how many there are and opens into links that open in a new tab', async () => {
    const { page, host } = await render();
    expect(title(host).textContent).toBe('Used 2 sources');
    await click(trigger(host));
    expect(await accessibleNames(page, 'link')).toEqual([
      'First page (opens in a new tab)',
      'example.org (opens in a new tab)',
    ]);
    for (const link of links(host)) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noreferrer noopener');
    }
  });

  test('is reached by keyboard', async () => {
    const { host } = await render();
    trigger(host).focus();
    await press('{Enter}');
    expect(host.open).toBe(true);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(links(host)[0]);
  });

  test('counts a URL once, and says one for one', async () => {
    const { host } = await render('', [sources[0], sources[0]]);
    expect(title(host).textContent).toBe('Used 1 source');
    expect(links(host).length).toBe(1);
  });

  test('makes no link of a URL that could run a script', async () => {
    const { page, host } = await render('open', [
      { url: 'javascript:alert(1)', title: 'Bad' },
      { url: ' JaVa\tScript:alert(2)', title: 'Worse' },
      { url: 'data:text/html,<script>1</script>', title: 'Data' },
    ]);
    expect(title(host).textContent).toBe('Used 3 sources');
    expect(links(host)).toEqual([]);
    expect(await accessibleNames(page, 'link')).toEqual([]);
    expect((await accessibleNames(page, 'listitem')).length).toBe(3);
    expect(own(host).textContent).toContain('Worse');
  });

  test('takes a title that looks like markup as text', async () => {
    const { host } = await render('open', [{ url: 'https://example.com', title: '<img src=x onerror=alert(1)>' }]);
    expect(own(host).querySelector('img')).toBeNull();
    expect(links(host)[0].textContent).toContain('<img');
  });

  test('shows nothing with no sources and no status', async () => {
    const { host } = await render('', []);
    expect(host.getBoundingClientRect().height).toBe(0);
    host.status = 'running';
    await settle();
    expect(title(host).textContent).toBe('Searching for sources');
    expect(host.getBoundingClientRect().height).toBeGreaterThan(0);
  });

  test('writes its labels and numbers as asked, with icons if wanted', async () => {
    const many = Array.from({ length: 1000 }, (_, index) => ({ url: `https://example.com/${index}` }));
    const { host } = await render('label="{count} Quellen" locale="de-DE" item-icons', many);
    expect(title(host).textContent).toBe('1.000 Quellen');
    expect(links(host)[0].querySelectorAll('shadcn-trace-icon').length).toBe(2);
  });

  test('keeps its links and focus as sources arrive, and says the count once', async () => {
    const { host } = await render('status="running"', [sources[0]]);
    await click(trigger(host));
    const first = links(host)[0];
    first.focus();
    const fired = vi.fn();
    host.addEventListener('ai-sources-open-change', fired);
    const list = [sources[0]];
    for (let index = 0; index < 300; index += 1) {
      list.push({ url: `https://example.com/${index}` });
      host.sources = [...list];
      if (index % 25 === 0) await settle();
    }
    await settle();
    expect(announced(host)).toBe('');
    host.status = undefined;
    await settle();

    expect(links(host)[0]).toBe(first);
    expect(deepActiveElement()).toBe(first);
    expect(host.open).toBe(true);
    expect(fired).not.toHaveBeenCalled();
    expect(announced(host)).toBe('Used 301 sources');
  });

  test('passes axe', async () => {
    const { page } = await render('open');
    expect(await axeViolations(page)).toEqual([]);
  });
});
