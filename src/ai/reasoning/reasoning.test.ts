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
import type { AiReasoning, AiReasoningOpenChangeDetail } from './index.js';

const reasoning = (attributes = '', body = 'The build log shows where the time goes.') =>
  `<div style="width: 320px"><shadcn-ai-reasoning ${attributes}>${body}</shadcn-ai-reasoning></div>`;

const element = (page: ParentNode) => get<AiReasoning>(page, 'shadcn-ai-reasoning');
const title = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-title')!.textContent!.trim();
const description = (host: Element) =>
  host.shadowRoot!.querySelector('shadcn-trace-description')?.textContent!.trim();
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => host.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();
const hasTrigger = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-collapsible-trigger') !== null;

const events = (target: Element) => {
  const seen: AiReasoningOpenChangeDetail[] = [];
  target.addEventListener('ai-reasoning-open-change', (event) =>
    seen.push((event as CustomEvent<AiReasoningOpenChangeDetail>).detail),
  );
  return seen;
};

/** Waits, so that a time the element measures is at least this long. */
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('the line', () => {
  test('says how the thinking stands', async () => {
    const page = await mount(reasoning());
    const host = element(page);
    expect(title(host)).toBe('Thought');

    for (const [status, words] of [
      ['running', 'Thinking'],
      ['error', 'Failed to think'],
      ['pending', 'Waiting to think'],
    ]) {
      host.setAttribute('status', status);
      await settle();
      expect(title(host)).toBe(words);
    }
  });

  test('takes its words from attributes', async () => {
    const page = await mount(reasoning('running-label="Denkt nach" label="Gedacht" duration-label="{duration} gedacht"'));
    const host = element(page);
    expect(title(host)).toBe('Gedacht');

    host.status = 'running';
    await settle();
    expect(title(host)).toBe('Denkt nach');

    host.status = undefined;
    host.duration = 5;
    await settle();
    expect(title(host)).toMatch(/^5s gedacht$|^1s gedacht$/);
  });

  test('is a plain line until there is something to read', async () => {
    const page = await mount(reasoning('status="running"', ''));
    const host = element(page);
    expect(hasTrigger(host)).toBe(false);

    host.append('I should check');
    await settle();

    expect(hasTrigger(host)).toBe(true);
    expect(trigger(host).getAttribute('aria-expanded')).toBe('true');
  });

  test('keeps the line breaks of text and leaves elements to lay themselves out', async () => {
    const page = await mount(reasoning('open', 'One\ntwo') + reasoning('open', '<p>One</p>'));
    const [text, elements] = page.querySelectorAll('shadcn-ai-reasoning');
    const box = (host: Element) => part(host.shadowRoot!.querySelector('shadcn-trace-collapsible-content')!, 'content');

    expect(getComputedStyle(box(text)).whiteSpace).toBe('pre-wrap');
    expect(getComputedStyle(box(elements)).whiteSpace).toBe('normal');
  });
});

describe('opening', () => {
  test('opens while it thinks and closes when it is done', async () => {
    const page = await mount(reasoning());
    const host = element(page);
    const seen = events(host);
    expect(host.open).toBe(false);

    host.status = 'running';
    await settle();
    expect(host.open).toBe(true);
    expect(trigger(host).getAttribute('aria-expanded')).toBe('true');

    host.status = undefined;
    await settle();
    expect(host.open).toBe(false);
    expect(seen).toEqual([
      { open: true, reason: 'status' },
      { open: false, reason: 'status' },
    ]);
  });

  test('starts open when it is added already running', async () => {
    const page = await mount(reasoning('status="running"'));
    expect(element(page).open).toBe(true);
  });

  test('leaves it as the reader left it', async () => {
    const page = await mount(reasoning('status="running"'));
    const host = element(page);
    const seen = events(host);

    await click(trigger(host));
    expect(host.open).toBe(false);
    host.status = undefined;
    await settle();
    host.status = 'running';
    await settle();
    expect(host.open).toBe(false);

    await click(trigger(host));
    host.status = undefined;
    await settle();
    expect(host.open).toBe(true);
    expect(seen).toEqual([
      { open: false, reason: 'trigger-press' },
      { open: true, reason: 'trigger-press' },
    ]);
  });

  test('can be refused, by the reader’s press and by the status', async () => {
    const page = await mount(reasoning());
    const host = element(page);
    const refused = vi.fn((event: Event) => event.preventDefault());
    host.addEventListener('ai-reasoning-open-change', refused);

    await click(trigger(host));
    expect(host.open).toBe(false);
    expect(trigger(host).getAttribute('aria-expanded')).toBe('false');

    host.status = 'running';
    await settle();
    expect(host.open).toBe(false);
    expect(refused).toHaveBeenCalledTimes(2);
  });

  test('fires nothing when a script opens it, and keeps trace events inside', async () => {
    const page = await mount(reasoning());
    const host = element(page);
    const seen = events(host);
    const leaked = vi.fn();
    page.addEventListener('trace-collapsible-open-change', leaked);

    host.open = true;
    await settle();
    expect(seen).toEqual([]);

    await click(trigger(host));
    expect(seen).toHaveLength(1);
    expect(leaked).not.toHaveBeenCalled();
  });

  test('opens from the keyboard and returns focus to the line', async () => {
    const page = await mount(reasoning('', '<a href="#x">the log</a>'));
    const host = element(page);
    trigger(host).focus();

    await press('{Enter}');
    expect(host.open).toBe(true);
    get(page, 'a').focus();
    host.open = false;
    await settle();
    expect(deepActiveElement()).toBe(trigger(host));
  });

  test('does not open while disabled', async () => {
    const page = await mount(reasoning('disabled'));
    const host = element(page);
    expect(trigger(host).disabled).toBe(true);
  });
});

describe('the time', () => {
  test('is the page’s, in the title', async () => {
    const page = await mount(reasoning('duration="12"'));
    expect(title(element(page))).toBe('Thought for 12s');
  });

  test('can go after the title', async () => {
    const page = await mount(reasoning('duration="200" duration-position="description"'));
    const host = element(page);
    expect(title(host)).toBe('Thought');
    expect(description(host)).toBe('3m 20s');
  });

  test('is written in the locale asked for', async () => {
    const page = await mount(reasoning('duration="2.5" locale="de"'));
    const expected = new Intl.NumberFormat('de', { style: 'unit', unit: 'second', unitDisplay: 'narrow' }).format(2.5);
    expect(title(element(page))).toBe(`Thought for ${expected}`);
  });

  test('is measured when the page gives none', async () => {
    const page = await mount(reasoning('status="running"'));
    const host = element(page);
    await pause(1600);
    host.status = undefined;
    await settle();

    expect(title(host)).toMatch(/^Thought for [2-9]s$/);
  });

  test('is left out of what was never seen running', async () => {
    const page = await mount(reasoning());
    expect(title(element(page))).toBe('Thought');
  });
});

describe('a stream', () => {
  test('adds text without redrawing, stealing focus or closing, and speaks once at the end', async () => {
    const page = await mount(`<button>Elsewhere</button>${reasoning('status="running"', 'Start.')}`);
    const host = element(page);
    const button = get<HTMLButtonElement>(page, 'button');
    await click(button);
    const first = host.firstChild!;
    const line = part(host, 'line');
    const lineBox = line.getBoundingClientRect();
    const said: string[] = [];
    new MutationObserver(() => said.push(announced(host))).observe(host.shadowRoot!.querySelector('[role="status"]')!, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    for (let index = 0; index < 300; index += 1) {
      host.append(` word${index}`);
      if (index % 30 === 0) await settle();
    }
    await settle();

    expect(host.firstChild).toBe(first);
    expect(part(host, 'line')).toBe(line);
    expect(line.getBoundingClientRect()).toEqual(lineBox);
    expect(deepActiveElement()).toBe(button);
    expect(host.open).toBe(true);
    expect(said.filter(Boolean)).toEqual([]);

    host.duration = 4;
    host.status = undefined;
    await settle();
    expect(said.filter(Boolean)).toEqual(['Thought for 4s']);
  });
});

describe('to assistive technology', () => {
  test('is a button named by its title', async () => {
    const page = await mount(reasoning('duration="5"'));
    expect(await accessibleNames(page, 'button')).toEqual(['Thought for 5s']);
  });

  test('is named by aria-label when there is one', async () => {
    const page = await mount(reasoning('aria-label="Reasoning about the build"'));
    expect(await accessibleNames(page, 'button')).toEqual(['Reasoning about the build']);
  });

  test('passes axe, closed, open and running', async () => {
    const page = await mount(reasoning('duration="5"') + reasoning('open') + reasoning('status="running"'));
    expect(await axeViolations(page)).toEqual([]);
  });

  test('mirrors the line right to left', async () => {
    const page = await mount(`<div dir="rtl">${reasoning()}</div>`);
    const line = part(element(page), 'line');
    const icon = element(page).shadowRoot!.querySelector('shadcn-trace-icon')!;
    const text = element(page).shadowRoot!.querySelector('shadcn-trace-title')!;
    expect(icon.getBoundingClientRect().left).toBeGreaterThan(text.getBoundingClientRect().left);
    expect(line.getBoundingClientRect().right).toBeCloseTo(element(page).getBoundingClientRect().right, 0);
  });
});
