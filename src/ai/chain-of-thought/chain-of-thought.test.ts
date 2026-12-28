import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  settle,
} from '../../../test/helpers.js';
import '../tool/index.js';
import './index.js';
import type { AiChainOfThought } from './index.js';

const step = (title: string, status = '') =>
  `<shadcn-trace-line ${status ? `status="${status}"` : ''}><shadcn-trace-title>${title}</shadcn-trace-title></shadcn-trace-line>`;

const chain = (steps: string, attributes = '') =>
  `<div style="width: 360px"><shadcn-ai-chain-of-thought ${attributes}><shadcn-trace>${steps}</shadcn-trace></shadcn-ai-chain-of-thought></div>`;

const element = (page: ParentNode) => get<AiChainOfThought>(page, 'shadcn-ai-chain-of-thought');
const title = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-title')!.textContent!.trim();
const status = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-line')!.getAttribute('status');
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => host.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();

describe('the summary', () => {
  test('counts the steps', async () => {
    const page = await mount(chain(step('Read the log')));
    const host = element(page);
    expect(title(host)).toBe('Researched in 1 step');

    get(page, 'shadcn-trace').insertAdjacentHTML('beforeend', step('Searched the web') + step('Searched the code'));
    await settle();
    expect(title(host)).toBe('Researched in 3 steps');
    expect(status(host)).toBeNull();
  });

  test('counts those that failed, of lines, lines that open, links and AI elements', async () => {
    const page = await mount(
      chain(`
        ${step('Read', 'error')}
        <shadcn-trace-collapsible><shadcn-trace-collapsible-trigger>${step('Search', 'error')}</shadcn-trace-collapsible-trigger></shadcn-trace-collapsible>
        <a href="#x">${step('Open')}</a>
        <shadcn-ai-tool name="a" status="error"></shadcn-ai-tool>
        <shadcn-ai-tool name="b" approval="denied" status="error"></shadcn-ai-tool>
      `),
    );
    const host = element(page);
    expect(title(host)).toBe('Researched in 5 steps, 3 failed');
    expect(status(host)).toBe('error');

    get(page, 'shadcn-trace-line').removeAttribute('status');
    await settle();
    expect(title(host)).toBe('Researched in 5 steps, 2 failed');
  });

  test('takes its words and numbers from attributes and the locale', async () => {
    const page = await mount(
      chain(step('a') + step('b', 'error'), 'locale="de" label="{count} Schritte" failed-label="{count} fehlgeschlagen"'),
    );
    expect(title(element(page))).toBe(
      new Intl.ListFormat('de', { type: 'unit', style: 'short' }).format(['2 Schritte', '1 fehlgeschlagen']),
    );
  });

  test('says it is researching while it runs, and opens and closes with it', async () => {
    const page = await mount(chain(step('Read'), 'status="running"'));
    const host = element(page);
    expect(title(host)).toBe('Researching');
    expect(host.open).toBe(true);

    host.status = undefined;
    await settle();
    expect(host.open).toBe(false);
    expect(announced(host)).toBe('Researched in 1 step');
  });

  test('is a plain line until there are steps', async () => {
    const page = await mount('<shadcn-ai-chain-of-thought status="running"></shadcn-ai-chain-of-thought>');
    const host = element(page);
    expect(host.shadowRoot!.querySelector('button, shadcn-trace-collapsible')).toBeNull();
    host.innerHTML = `<shadcn-trace>${step('Read')}</shadcn-trace>`;
    await settle();
    expect(trigger(host).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('a stream of steps', () => {
  test('keeps what is there, the reader’s focus and their open step, and speaks once', async () => {
    const page = await mount(
      chain(
        '<shadcn-trace-collapsible><shadcn-trace-collapsible-trigger><shadcn-trace-line><shadcn-trace-title>Read the log</shadcn-trace-title></shadcn-trace-line></shadcn-trace-collapsible-trigger><shadcn-trace-collapsible-content>images 3m</shadcn-trace-collapsible-content></shadcn-trace-collapsible>',
        'status="running"',
      ),
    );
    const host = element(page);
    const opened = get(page, 'shadcn-trace-collapsible');
    const button = part<HTMLButtonElement>(get(page, 'shadcn-trace-collapsible-trigger'), 'collapsible-trigger');
    await click(button);
    const trace = get(page, 'shadcn-trace');

    for (let index = 0; index < 300; index += 1) {
      trace.insertAdjacentHTML('beforeend', step(`Step ${index}`, index === 5 ? 'error' : ''));
      if (index % 50 === 0) await settle();
    }
    await settle();

    expect(opened.hasAttribute('open')).toBe(true);
    expect(deepActiveElement()).toBe(button);
    expect(host.open).toBe(true);
    expect(announced(host)).toBe('');
    expect(title(host)).toBe('Researching');

    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('Researched in 301 steps, 1 failed');
    expect(opened.hasAttribute('open')).toBe(true);
  });
});

describe('to assistive technology', () => {
  test('is a button named by the summary, with a list of steps under it', async () => {
    const page = await mount(chain(step('Read') + step('Write'), 'open'));
    expect(await accessibleNames(page, 'button')).toEqual(['Researched in 2 steps']);
    expect((await accessibleNames(page, 'listitem')).length).toBe(2);
    expect(await axeViolations(page)).toEqual([]);
  });
});
