import { describe, expect, test } from 'vitest';
import { accessibleNames, axeViolations, click, deepActiveElement, get, mount, part, settle } from '../../../test/helpers.js';
import '../tool/index.js';
import './index.js';
import type { AiSubagent } from './index.js';

const subagent = (attributes = '', body = '') =>
  `<div style="width: 360px"><shadcn-ai-subagent ${attributes}>${body}</shadcn-ai-subagent></div>`;

const element = (page: ParentNode) => get<AiSubagent>(page, 'shadcn-ai-subagent');
const title = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-title')!.textContent!.trim();
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => host.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();

describe('a subagent', () => {
  test('says how the run stands', async () => {
    const page = await mount(subagent('name="the research agent"'));
    const host = element(page);
    expect(title(host)).toBe('Ran the research agent');
    for (const [status, words] of [
      ['running', 'Running the research agent'],
      ['error', 'Failed to run the research agent'],
      ['pending', 'Waiting to run the research agent'],
    ]) {
      host.setAttribute('status', status);
      await settle();
      expect(title(host)).toBe(words);
    }
  });

  test('shows how long it ran after the title', async () => {
    const page = await mount(subagent('duration="48"'));
    expect(element(page).shadowRoot!.querySelector('shadcn-trace-description')!.textContent!.trim()).toBe('48s');
  });

  test('is a plain line until there is something to open', async () => {
    const page = await mount(subagent('status="running"'));
    const host = element(page);
    expect(host.shadowRoot!.querySelector('shadcn-trace-collapsible')).toBeNull();
    host.innerHTML = '<p>Found it.</p>';
    await settle();
    expect(host.shadowRoot!.querySelector('shadcn-trace-collapsible')).not.toBeNull();
  });

  test('shows the model and tools as badges, then what is inside', async () => {
    const page = await mount(subagent('model="claude-sonnet" tools=\'["runCommand","readFile"]\' open', '<p>Task</p>'));
    const host = element(page);
    const badges = [...host.shadowRoot!.querySelectorAll('shadcn-badge')];
    expect(badges.map((badge) => badge.textContent!.trim())).toEqual(['claude-sonnet', 'runCommand', 'readFile']);
    const paragraph = get(page, 'p');
    expect(paragraph.getBoundingClientRect().top).toBeGreaterThan(badges[0].getBoundingClientRect().bottom);
    expect(getComputedStyle(paragraph).marginTop).toBe('0px');
  });

  test('keeps what the reader opened as calls arrive, and speaks once at the end', async () => {
    const page = await mount(
      subagent('name="it" status="running" open', '<shadcn-trace><shadcn-ai-tool name="first" output="x"></shadcn-ai-tool></shadcn-trace>'),
    );
    const host = element(page);
    const first = get(page, 'shadcn-ai-tool');
    const button = part<HTMLButtonElement>(part(first, 'trigger'), 'collapsible-trigger');
    await click(button);

    const trace = get(page, 'shadcn-trace');
    for (let index = 0; index < 200; index += 1) {
      trace.insertAdjacentHTML('beforeend', `<shadcn-ai-tool name="call ${index}"></shadcn-ai-tool>`);
      if (index % 50 === 0) await settle();
    }
    await settle();

    expect(first.hasAttribute('open')).toBe(true);
    expect(deepActiveElement()).toBe(button);
    expect(announced(host)).toBe('');
    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('Ran it');
    expect(host.open).toBe(true);
  });

  test('is a button named by its title, and passes axe', async () => {
    const page = await mount(
      subagent('name="it" model="m" tools=\'["t"]\' open', '<p>Task</p>') + subagent('status="running"', '<p>x</p>'),
    );
    expect(await accessibleNames(page, 'button')).toEqual(['Ran it', 'Running the subagent']);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('lets the reader open it', async () => {
    const page = await mount(subagent('', '<p>x</p>'));
    await click(trigger(element(page)));
    expect(element(page).open).toBe(true);
  });
});
