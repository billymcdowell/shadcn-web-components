import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiQueue, AiQueueTodo } from './index.js';

const todos: AiQueueTodo[] = [
  { title: 'Update the header', status: 'running', description: 'Use the new logo' },
  { title: 'Fix the footer' },
  { title: 'Read the brief', status: 'done' },
];

async function queue(attributes = '', data: AiQueueTodo[] = todos) {
  const page = await mount(`<div style="width: 360px"><shadcn-ai-queue ${attributes}></shadcn-ai-queue></div>`);
  const host = get<AiQueue>(page, 'shadcn-ai-queue');
  host.todos = data;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const section = (host: Element, name: string) => own(host).querySelector(`[data-section="${name}"]`);
const heading = (host: Element, name: string) =>
  section(host, name)?.querySelector(':scope > shadcn-trace-collapsible-trigger shadcn-trace-title')!.textContent;
const sectionButton = (host: Element, name: string) =>
  part<HTMLButtonElement>(get(section(host, name)!, ':scope > shadcn-trace-collapsible-trigger'), 'collapsible-trigger');
const titles = (host: Element, name: string) =>
  [...(section(host, name)?.querySelectorAll('[data-key] shadcn-trace-title') ?? [])].map((title) =>
    title.textContent!.replace(/\s+/g, ' ').trim(),
  );
const todoButton = (host: Element, key: string) =>
  part<HTMLButtonElement>(
    get(own(host), `[data-key="${key}"] > shadcn-trace-collapsible-trigger`),
    'collapsible-trigger',
  );
const announced = (host: Element) => own(host).querySelector('[role="status"]')!.textContent!.trim();

describe('a queue', () => {
  test('splits its todos into what is left and what is done, and counts them', async () => {
    const { host } = await queue('open completed-open');
    expect(heading(host, 'pending')).toBe('2 to do');
    expect(heading(host, 'completed')).toBe('1 completed');
    expect(titles(host, 'pending')).toEqual(['In progress: Update the header', 'To do: Fix the footer']);
    expect(titles(host, 'completed')).toEqual(['Done: Read the brief']);
  });

  test('shows no section that has nothing in it', async () => {
    const { host } = await queue('', [{ title: 'a' }]);
    expect(section(host, 'completed')).toBeNull();
    host.todos = [];
    await settle();
    expect(section(host, 'pending')).toBeNull();
  });

  test('opens and closes a section, with an event that can refuse', async () => {
    const { host } = await queue();
    const fired = vi.fn();
    const leaked = vi.fn();
    host.addEventListener('ai-queue-open-change', (event) => fired((event as CustomEvent).detail));
    host.addEventListener('trace-collapsible-open-change', leaked);

    await click(sectionButton(host, 'completed'));
    expect(host.completedOpen).toBe(true);
    expect(host.open).toBe(false);
    expect(fired).toHaveBeenLastCalledWith({ open: true, reason: 'trigger-press', section: 'completed' });

    host.addEventListener('ai-queue-open-change', (event) => event.preventDefault());
    await click(sectionButton(host, 'pending'));
    expect(host.open).toBe(false);
    expect(leaked).not.toHaveBeenCalled();
  });

  test('opens a todo with a description, and keeps it open as the list is sent again', async () => {
    const { host } = await queue('open');
    const events = vi.fn();
    host.addEventListener('ai-queue-open-change', events);
    await click(todoButton(host, 'Update the header'));
    const row = get(own(host), '[data-key="Update the header"]');
    expect(row.hasAttribute('open')).toBe(true);
    expect(row.textContent).toContain('Use the new logo');

    host.todos = todos.map((todo) => ({ ...todo }));
    await settle();
    expect(get(own(host), '[data-key="Update the header"]')).toBe(row);
    expect(row.hasAttribute('open')).toBe(true);
    expect(events).not.toHaveBeenCalled();
  });

  test('takes focus along with a todo that is done', async () => {
    const { host } = await queue('open completed-open');
    todoButton(host, 'Update the header').focus();
    host.todos = [{ ...todos[0], status: 'done' }, todos[1], todos[2]];
    await settle();
    expect(hasFocusWithin(get(section(host, 'completed')!, '[data-key="Update the header"]'))).toBe(true);
    await press('{Enter}');
    expect(get(own(host), '[data-key="Update the header"]').hasAttribute('open')).toBe(true);
  });

  test('puts focus on the completed heading when that is closed', async () => {
    const { host } = await queue('open');
    todoButton(host, 'Update the header').focus();
    host.todos = [{ ...todos[0], status: 'done' }, todos[1], todos[2]];
    await settle();
    expect(hasFocusWithin(get(section(host, 'completed')!, ':scope > shadcn-trace-collapsible-trigger'))).toBe(true);
  });

  test('keeps two todos with one title apart', async () => {
    const { host } = await queue('open', [{ title: 'Retry' }, { title: 'Retry' }]);
    expect(titles(host, 'pending')).toEqual(['To do: Retry', 'To do: Retry']);
  });

  test('writes its labels and numbers as asked, and is named by aria-label', async () => {
    const many = Array.from({ length: 1200 }, (_, index) => ({ title: `${index}` }));
    const { page, host } = await queue(
      'aria-label="Tasks" locale="de-DE" label="{count} offen" one-label="{count} offen" hide-icon',
      many,
    );
    expect(heading(host, 'pending')).toBe('1.200 offen');
    expect(section(host, 'pending')!.querySelector(':scope > shadcn-trace-collapsible-trigger shadcn-trace-icon')).toBeNull();
    expect(await accessibleNames(page, 'list')).toContain('Tasks');
  });

  test('keeps its rows and focus over a long stream, and says the counts once', async () => {
    const { host } = await queue('open status="running"', [{ title: 'Todo 0', description: 'd' }]);
    const button = todoButton(host, 'Todo 0');
    button.focus();
    const list: AiQueueTodo[] = [{ title: 'Todo 0', description: 'd' }];
    for (let index = 1; index <= 300; index += 1) {
      list.push({ title: `Todo ${index}`, status: index % 2 ? 'done' : 'pending' });
      host.todos = [...list];
      if (index % 25 === 0) await settle();
    }
    await settle();
    expect(todoButton(host, 'Todo 0')).toBe(button);
    expect(hasFocusWithin(host)).toBe(true);
    expect(announced(host)).toBe('');

    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('151 to do, 150 completed');
  });

  test('passes axe', async () => {
    const { page } = await queue('open completed-open status="running"');
    expect(await axeViolations(page)).toEqual([]);
  });
});
