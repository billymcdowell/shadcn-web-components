import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, axeViolations, click, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { AiTask } from './index.js';

const step = (title: string) => `<shadcn-trace-line><shadcn-trace-title>${title}</shadcn-trace-title></shadcn-trace-line>`;

const task = (attributes = '', steps = step('Searched for app/page.tsx'), title = 'Found the project files') =>
  `<div style="width: 360px"><shadcn-ai-task ${attributes}><span slot="title">${title}</span>${
    steps && `<shadcn-trace>${steps}</shadcn-trace>`
  }</shadcn-ai-task></div>`;

const element = (page: ParentNode) => get<AiTask>(page, 'shadcn-ai-task');
const line = (host: Element) => host.shadowRoot!.querySelector('shadcn-trace-line')!;
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => host.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();

describe('a task', () => {
  test('is named by its title, and opens into its steps', async () => {
    const page = await mount(task());
    expect(await accessibleNames(page, 'button')).toEqual(['Found the project files']);
    expect((await accessibleNames(page, 'listitem')).length).toBe(0);

    await click(trigger(element(page)));
    expect((await accessibleNames(page, 'listitem')).length).toBe(1);
  });

  test('is called by its label without a title', async () => {
    const page = await mount('<shadcn-ai-task label="Aufgabe"></shadcn-ai-task>');
    expect(element(page).shadowRoot!.querySelector('slot[name="title"]')!.textContent).toBe('Aufgabe');
  });

  test('takes its status, and opens while it runs', async () => {
    const page = await mount(task('status="running"'));
    const host = element(page);
    expect(line(host).getAttribute('status')).toBe('running');
    expect(host.open).toBe(true);

    host.status = 'error';
    await settle();
    expect(host.open).toBe(false);
    expect(line(host).getAttribute('status')).toBe('error');
  });

  test('announces its title when it ends, as the page has written it by then', async () => {
    const page = await mount(task('status="running"', step('a'), 'Finding the project files'));
    const host = element(page);
    expect(announced(host)).toBe('');
    get(page, '[slot="title"]').textContent = 'Found the project files';
    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('Found the project files');
  });

  test('stays as the reader left it as steps arrive and it ends', async () => {
    const page = await mount(task('status="running"'));
    const host = element(page);
    const fired = vi.fn();
    host.addEventListener('ai-task-open-change', fired);
    await click(trigger(host));
    const trace = get(page, 'shadcn-trace');
    const first = trace.firstElementChild;

    for (let index = 0; index < 300; index += 1) {
      trace.insertAdjacentHTML('beforeend', step(`Read file ${index}`));
      if (index % 50 === 0) await settle();
    }
    host.status = undefined;
    await settle();

    expect(host.open).toBe(false);
    expect(trace.firstElementChild).toBe(first);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  test('passes axe', async () => {
    const page = await mount(task('open') + task('status="running"') + task('status="error"', ''));
    expect(await axeViolations(page)).toEqual([]);
  });
});
