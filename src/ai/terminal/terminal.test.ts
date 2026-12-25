import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  hasFocusWithin,
  mount,
  part,
  settle,
} from '../../../test/helpers.js';
import '../../components/code-block/index.js';
import './index.js';
import type { AiTerminal } from './index.js';

const e = '\x1b';

async function terminal(attributes = '', output = '', children = '') {
  const page = await mount(
    `<div style="width: 360px"><shadcn-ai-terminal ${attributes}>${children}</shadcn-ai-terminal></div>`,
  );
  const host = get<AiTerminal>(page, 'shadcn-ai-terminal');
  host.output = output;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const line = (host: Element) => own(host).querySelector('shadcn-trace-line')!;
const title = (host: Element) =>
  line(host).querySelector('shadcn-trace-title')!.textContent!.replace(/\s+/g, ' ').trim();
const content = (host: Element) => own(host).querySelector('shadcn-code-block-content')!;
const box = (host: Element) => content(host).shadowRoot!.querySelector('pre')!;
const spans = (host: Element) => [...content(host).shadowRoot!.querySelectorAll<HTMLElement>('code .text span')];
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => own(host).querySelector('[role="status"]')!.textContent!.trim();
const fromEnd = (element: Element) => element.scrollHeight - element.scrollTop - element.clientHeight;
const lines = (count: number) => Array.from({ length: count }, (_, index) => `line ${index}`).join('\n');

describe('a terminal', () => {
  test('says what ran and how it ended', async () => {
    const { host } = await terminal('command="pnpm lint"');
    expect(title(host)).toBe('Ran pnpm lint');
    for (const [status, expected] of [
      ['running', 'Running pnpm lint'],
      ['pending', 'Waiting to run pnpm lint'],
      ['error', 'Failed to run pnpm lint'],
    ] as const) {
      host.status = status;
      await settle();
      expect(title(host)).toBe(expected);
    }
    host.exitCode = 2;
    await settle();
    expect(title(host)).toBe('pnpm lint exited with code 2');
    expect(line(host).getAttribute('status')).toBe('error');
  });

  test('is failed by an exit code other than 0, from the attribute too', async () => {
    const { host } = await terminal('command="x" exit-code="1"');
    expect(line(host).getAttribute('status')).toBe('error');
    host.exitCode = 0;
    await settle();
    expect(line(host).getAttribute('status')).toBeNull();
    expect(title(host)).toBe('Ran x');
  });

  test('is a plain line until there is output, then opens while it runs', async () => {
    const { page, host } = await terminal('command="pnpm build" status="running"');
    expect(await accessibleNames(page, 'button')).toEqual([]);

    host.output = `${e}[`;
    await settle();
    expect(host.open).toBe(false);

    host.output = 'building';
    await settle();
    expect(host.open).toBe(true);
    expect(box(host).textContent).toBe('building');

    host.status = undefined;
    await settle();
    expect(host.open).toBe(true);
    expect(announced(host)).toBe('Ran pnpm build');
  });

  test('stays closed for a command that had finished', async () => {
    const { host } = await terminal('command="x"', 'done');
    expect(host.open).toBe(false);
    await click(trigger(host));
    expect(box(host).textContent).toBe('done');
  });

  test('does not open again once the reader closed it', async () => {
    const { host } = await terminal('command="x" status="running"', 'a');
    await click(trigger(host));
    host.output = 'a\nb';
    await settle();
    expect(host.open).toBe(false);
  });

  test('shows colour codes as colours, and nothing as markup', async () => {
    const { host } = await terminal('open', `${e}[32m✓${e}[0m <img src=x onerror=alert(1)> ${e}[1;31mfailed${e}[0m`);
    // Plain text is left as text; only what has a style gets a span.
    await vi.waitFor(() => expect(spans(host).length).toBe(2));
    expect(box(host).textContent).toBe('✓ <img src=x onerror=alert(1)> failed');
    expect(content(host).shadowRoot!.querySelector('img')).toBeNull();
    const [tick, failed] = spans(host);
    expect(getComputedStyle(tick).color).not.toBe(getComputedStyle(box(host)).color);
    expect(getComputedStyle(failed).fontWeight).toBe('600');
  });

  test('takes its colours from custom properties', async () => {
    const { host } = await terminal('open style="--ansi-green: rgb(1, 2, 3)"', `${e}[32mok`);
    await vi.waitFor(() => expect(getComputedStyle(spans(host)[0]).color).toBe('rgb(1, 2, 3)'));
  });

  test('stays left to right in a right-to-left page, the command too', async () => {
    const { host } = await terminal('open dir="rtl" command="ls -la"', 'total 0');
    expect(getComputedStyle(box(host)).direction).toBe('ltr');
    expect(own(host).querySelector('bdi')!.getAttribute('dir')).toBe('ltr');
  });

  test('copies the output without its codes through a slotted button', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { host } = await terminal(
      'open',
      `${e}[32mok${e}[0m\n`,
      '<shadcn-code-block-copy-button slot="actions"></shadcn-code-block-copy-button>',
    );
    await click(get(host, 'shadcn-code-block-copy-button'));
    expect(write).toHaveBeenCalledWith('ok');
    write.mockRestore();
  });

  test('follows the end of a long stream, unless the reader scrolled up', async () => {
    const { host } = await terminal('command="x" status="running"', lines(1));
    const fired = vi.fn();
    host.addEventListener('ai-terminal-open-change', fired);
    let output = lines(1);
    for (let index = 1; index < 200; index += 1) {
      output += `\nline ${index}`;
      host.output = output;
      if (index % 40 === 0) await settle();
    }
    await settle();
    const pre = box(host);
    const first = content(host).shadowRoot!.querySelector('code .line')!;
    expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight);
    await vi.waitFor(() => expect(fromEnd(pre)).toBeLessThanOrEqual(2));

    pre.focus();
    pre.scrollTop = 0;
    await new Promise((resolve) => pre.addEventListener('scroll', resolve, { once: true }));
    for (let index = 200; index < 300; index += 1) {
      output += `\nline ${index}`;
      host.output = output;
      if (index % 25 === 0) await settle();
    }
    await settle();
    expect(box(host)).toBe(pre);
    expect(pre.scrollTop).toBe(0);
    expect(hasFocusWithin(host)).toBe(true);
    expect(content(host).shadowRoot!.querySelector('code .line')).toBe(first);
    expect(announced(host)).toBe('');
    expect(fired).not.toHaveBeenCalled();

    pre.scrollTop = pre.scrollHeight;
    await new Promise((resolve) => pre.addEventListener('scroll', resolve, { once: true }));
    host.output = `${output}\nlast`;
    host.status = undefined;
    await settle();
    await vi.waitFor(() => expect(fromEnd(pre)).toBeLessThanOrEqual(2));
    expect(announced(host)).toBe('Ran x');
  });

  test('writes its labels and numbers as asked, and is named by aria-label', async () => {
    const { page, host } = await terminal(
      'aria-label="Build log" command="make" exit-code="1000" locale="de-DE" exit-label="{command}: {code}" open output-label="Ausgabe"',
      'x',
    );
    expect(title(host)).toBe('make: 1.000');
    expect(await accessibleNames(page, 'button')).toEqual(['Build log']);
    expect(box(host).getAttribute('aria-label')).toBe('Ausgabe');
  });

  test('passes axe', async () => {
    const colours = [30, 31, 32, 33, 34, 35, 36, 37, 90, 91, 92, 93, 94, 95, 96, 97]
      .map((code) => `${e}[${code}mcolour ${code}${e}[0m`)
      .join('\n');
    const { page } = await terminal('command="x" open', `${colours}\n${e}[2mdim${e}[0m ${e}[7minverse`);
    expect(await axeViolations(page)).toEqual([]);
  });
});
