import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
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
import '../../components/sheet/index.js';
import './index.js';
import type { AiTool, AiToolApprovalDetail } from './index.js';

const tool = (attributes = '', body = '') =>
  `<div style="width: 360px"><shadcn-ai-tool ${attributes}>${body}</shadcn-ai-tool></div>`;

const element = (page: ParentNode) => get<AiTool>(page, 'shadcn-ai-tool');
const line = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-line')!;
const title = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-title')!.textContent!.trim();
const hasTrigger = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-collapsible-trigger') !== null;
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const codes = (host: Element) =>
  [...host.shadowRoot!.querySelectorAll('shadcn-code-block-content')].map((content) => content.text);
const headings = (host: Element) =>
  [...host.shadowRoot!.querySelectorAll('shadcn-code-block-title')].map((heading) => heading.textContent);
const buttons = (host: Element) => [...host.shadowRoot!.querySelectorAll('shadcn-button')];
const announced = (host: Element) => host.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();

describe('the states', () => {
  test.each([
    ['name="pnpm test" status="running"', 'Running pnpm test', 'running'],
    ['name="pnpm test"', 'Ran pnpm test', null],
    ['name="pnpm test" status="error"', 'Failed to run pnpm test', 'error'],
    ['name="pnpm test" status="pending"', 'Waiting to run pnpm test', 'pending'],
    ['name="rm -rf dist" approval="denied"', 'Denied rm -rf dist', null],
    ['name="rm -rf dist" approval="denied" status="running"', 'Denied rm -rf dist', null],
    ['name="rm -rf dist" approval="approved" status="running"', 'Running rm -rf dist', 'running'],
  ])('%s', async (attributes, words, status) => {
    const page = await mount(tool(attributes));
    const host = element(page);
    expect(title(host)).toBe(words);
    expect(line(host).getAttribute('status')).toBe(status);
    expect(hasTrigger(host)).toBe(false);
  });

  test('takes other words, such as for reading a file', async () => {
    const page = await mount(
      tool('name="package.json" running-label="Reading {name}" label="Read {name}" error-label="Failed to read {name}"'),
    );
    const host = element(page);
    expect(title(host)).toBe('Read package.json');
    host.status = 'running';
    await settle();
    expect(title(host)).toBe('Reading package.json');
    host.status = 'error';
    await settle();
    expect(title(host)).toBe('Failed to read package.json');
  });

  test('shows the name as text, whatever is in it', async () => {
    const page = await mount(tool());
    const host = element(page);
    host.name = '<img src=x onerror=alert(1)>';
    await settle();
    expect(title(host)).toBe('Ran <img src=x onerror=alert(1)>');
    expect(host.shadowRoot!.querySelector('img')).toBeNull();
  });
});

describe('input and output', () => {
  test('open under the line, text as it is', async () => {
    const page = await mount(tool('name="git status" output=" M app/route.ts"'));
    const host = element(page);
    expect(hasTrigger(host)).toBe(true);
    expect(codes(host)).toEqual([' M app/route.ts']);
    expect(headings(host)).toEqual([]);
  });

  test('show any JSON value, under headings when there are both', async () => {
    const page = await mount(tool('name="weather"'));
    const host = element(page);
    host.input = { city: 'Leeds', days: 2 };
    host.output = [1, true, null];
    await settle();

    expect(codes(host)).toEqual([
      JSON.stringify({ city: 'Leeds', days: 2 }, null, 2),
      JSON.stringify([1, true, null], null, 2),
    ]);
    expect(headings(host)).toEqual(['Input', 'Output']);
  });

  test('survive values that JSON cannot take', async () => {
    const page = await mount(tool('name="x"'));
    const host = element(page);
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    host.output = loop;
    await settle();
    expect(codes(host)).toEqual(['[object Object]']);
    host.output = 10n;
    await settle();
    expect(codes(host)).toEqual(['10']);
  });

  test('show the error in place of the output', async () => {
    const page = await mount(tool('name="pnpm dev" status="error" output="half" error="Timed out after 120 seconds."'));
    expect(codes(element(page))).toEqual(['Timed out after 120 seconds.']);
  });

  test('can be the page’s own elements', async () => {
    const page = await mount(
      tool('name="search" open output="ignored"', '<p slot="input">Query</p><p slot="output">Results</p>'),
    );
    const host = element(page);
    expect(codes(host)).toEqual([]);
    expect(get(page, '[slot="output"]').getBoundingClientRect().height).toBeGreaterThan(0);
    expect(get(page, '[slot="input"]').getBoundingClientRect().height).toBeGreaterThan(0);
  });

  test('cap a long output and let it scroll', async () => {
    const page = await mount(tool('name="seq" open'));
    const host = element(page);
    host.output = Array.from({ length: 100 }, (_, index) => `line ${index}`).join('\n');
    await settle();
    const content = host.shadowRoot!.querySelector('shadcn-code-block-content')!;
    const pre = part(content, 'content');
    expect(content.getBoundingClientRect().height).toBe(256);
    expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight);
  });
});

describe('approval', () => {
  const ask = () => tool('name="rm -rf dist" approval="requested" approval-description="It runs in this project."');

  test('asks, with two buttons, and takes the answer', async () => {
    const page = await mount(ask());
    const host = element(page);
    const answers: AiToolApprovalDetail[] = [];
    page.addEventListener('ai-tool-approval', (event) => answers.push((event as CustomEvent).detail));

    expect(await accessibleNames(page, 'group')).toContain('Run rm -rf dist?');
    expect(await accessibleNames(page, 'button')).toEqual(['Deny', 'Approve']);

    buttons(host)[1].focus();
    await press('{Enter}');

    expect(answers).toEqual([{ approved: true, value: '' }]);
    expect(host.approval).toBe('approved');
    expect(host.status).toBe('running');
    expect(title(host)).toBe('Running rm -rf dist');
    expect(hasFocusWithin(host)).toBe(true);
  });

  test('says which request was answered, and does not answer while disabled', async () => {
    const page = await mount(tool('name="x" approval="requested" value="call-7" disabled'));
    const host = element(page);
    const answers: AiToolApprovalDetail[] = [];
    page.addEventListener('ai-tool-approval', (event) => answers.push((event as CustomEvent).detail));
    buttons(host)[1].click();
    await settle();
    expect(answers).toEqual([]);

    host.disabled = false;
    await settle();
    await click(buttons(host)[1]);
    expect(answers).toEqual([{ approved: true, value: 'call-7' }]);
  });

  test('takes a denial', async () => {
    const page = await mount(ask());
    const host = element(page);
    await click(buttons(host)[0]);
    expect(host.approval).toBe('denied');
    expect(title(host)).toBe('Denied rm -rf dist');
  });

  test('keeps asking when the answer is refused', async () => {
    const page = await mount(ask());
    const host = element(page);
    host.addEventListener('ai-tool-approval', (event) => event.preventDefault());
    await click(buttons(host)[1]);
    expect(host.approval).toBe('requested');
    expect(buttons(host)).toHaveLength(2);
  });

  test('is announced', async () => {
    const page = await mount(tool('name="rm -rf dist"'));
    const host = element(page);
    host.approval = 'requested';
    await settle();
    expect(announced(host)).toBe('Run rm -rf dist?');
  });

  test('takes its words from attributes', async () => {
    const page = await mount(
      tool('name="x" approval="requested" approval-label="{name} ausführen?" approve-label="Ja" deny-label="Nein"'),
    );
    expect(await accessibleNames(page, 'button')).toEqual(['Nein', 'Ja']);
    expect(await accessibleNames(page, 'group')).toContain('x ausführen?');
  });

  test('fires nothing for a script’s answer', async () => {
    const page = await mount(ask());
    const host = element(page);
    const fired = vi.fn();
    host.addEventListener('ai-tool-approval', fired);
    host.approval = 'approved';
    await settle();
    expect(fired).not.toHaveBeenCalled();
  });
});

describe('among other elements', () => {
  test('is one row of a trace, with others', async () => {
    const page = await mount(
      `<shadcn-trace aria-label="Calls">
        <shadcn-ai-tool name="node --version" output="v24"></shadcn-ai-tool>
        <shadcn-ai-tool name="pnpm --version" status="running"></shadcn-ai-tool>
      </shadcn-trace>`,
    );
    expect(await accessibleNames(page, 'list')).toEqual(['Calls']);
    expect(await accessibleNames(page, 'button')).toEqual(['Ran node --version']);
  });

  test('opens a sheet when a plain line is its trigger', async () => {
    const page = await mount(
      `<shadcn-trace><shadcn-sheet><shadcn-sheet-trigger>
        <shadcn-ai-tool name="package.json" label="Read {name}"><svg slot="trailing-icon" viewBox="0 0 24 24"></svg></shadcn-ai-tool>
      </shadcn-sheet-trigger><shadcn-sheet-content><shadcn-sheet-header><shadcn-sheet-title>package.json</shadcn-sheet-title></shadcn-sheet-header></shadcn-sheet-content></shadcn-sheet></shadcn-trace>`,
    );
    expect(await accessibleNames(page, 'button')).toEqual(['Read package.json']);
    await click(element(page));
    expect(get(page, 'shadcn-sheet').hasAttribute('open')).toBe(true);
  });

  test('announces the end of a call once', async () => {
    const page = await mount(tool('name="pnpm test" status="running"'));
    const host = element(page);
    expect(announced(host)).toBe('');
    host.output = 'ok';
    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('Ran pnpm test');
  });

  test('keeps the reader’s focus and open line while output streams', async () => {
    const page = await mount(tool('name="seq" status="running" output="0"'));
    const host = element(page);
    await click(trigger(host));
    const button = trigger(host);
    const content = host.shadowRoot!.querySelector('shadcn-code-block-content')!;

    for (let index = 1; index < 300; index += 1) {
      host.output = `${host.output as string}\n${index}`;
      if (index % 30 === 0) await settle();
    }
    await settle();

    expect(host.open).toBe(true);
    expect(trigger(host)).toBe(button);
    expect(deepActiveElement()).toBe(button);
    expect(host.shadowRoot!.querySelector('shadcn-code-block-content')).toBe(content);
    expect(codes(host)[0].split('\n')).toHaveLength(300);
    expect(announced(host)).toBe('');
  });

  test('passes axe in each state', async () => {
    const page = await mount(
      tool('name="a" output="x" open') +
        tool('name="b" status="error" error="no" open') +
        tool('name="c" status="running"') +
        tool('name="d" approval="requested"') +
        tool('name="e" approval="denied"') +
        tool('name="f" status="pending" input="y"'),
    );
    expect(await axeViolations(page)).toEqual([]);
  });
});
