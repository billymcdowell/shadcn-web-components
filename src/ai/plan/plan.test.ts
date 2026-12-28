import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, axeViolations, click, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { AiPlan, AiPlanStep } from './index.js';

const steps: AiPlanStep[] = [
  { title: 'Read the components', status: 'done' },
  { title: 'Write the wrappers', status: 'running' },
  { title: 'Run the tests' },
];

async function plan(attributes = '', data: AiPlanStep[] | null = steps, children = '') {
  const page = await mount(`<div style="width: 360px"><shadcn-ai-plan ${attributes}>${children}</shadcn-ai-plan></div>`);
  const host = get<AiPlan>(page, 'shadcn-ai-plan');
  host.steps = data;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const line = (host: Element) => own(host).querySelector('shadcn-trace-line[part="line"]')!;
const rows = (host: Element) => [...own(host).querySelectorAll('shadcn-trace shadcn-trace-line:not([part])')];
const statuses = (host: Element) => rows(host).map((row) => row.getAttribute('status'));
const described = (host: Element) => own(host).querySelector('shadcn-trace-description')?.textContent;
const announced = (host: Element) => own(host).querySelector('[role="status"]')!.textContent!.trim();
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');

describe('a plan', () => {
  test('counts the steps that are done, and lists each with how it stands', async () => {
    const { page, host } = await plan('open', steps, '<span slot="title">Plan: migrate</span>');
    expect(described(host)).toBe('1 of 3 done');
    expect(rows(host).map((row) => row.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Done: Read the components',
      'In progress: Write the wrappers',
      'To do: Run the tests',
    ]);
    expect((await accessibleNames(page, 'listitem')).length).toBe(3);
    expect((await accessibleNames(page, 'button'))[0]).toContain('Plan: migrate');
  });

  test('shimmers the running step only while the plan runs', async () => {
    const { host } = await plan('status="running"');
    expect(statuses(host)).toEqual([null, 'running', 'pending']);

    host.status = undefined;
    await settle();
    expect(statuses(host)).toEqual([null, null, 'pending']);
  });

  test('is failed when a step failed, unless the agent is still running', async () => {
    const failed: AiPlanStep[] = [{ title: 'a', status: 'error' }];
    const { host } = await plan('', failed);
    expect(line(host).getAttribute('status')).toBe('error');
    expect(host.dataset.status).toBe('error');

    host.status = 'running';
    await settle();
    expect(line(host).getAttribute('status')).toBe('running');
  });

  test('shows what the page puts in it above the steps, and takes steps as JSON', async () => {
    const page = await mount(
      `<shadcn-ai-plan open steps='[{"title":"One","status":"done"}]'><p>Why this order.</p></shadcn-ai-plan>`,
    );
    const host = get<AiPlan>(page, 'shadcn-ai-plan');
    expect(described(host)).toBe('1 of 1 done');
    const details = get(page, 'p').getBoundingClientRect();
    expect(details.height).toBeGreaterThan(0);
    expect(details.bottom).toBeLessThanOrEqual(rows(host)[0].getBoundingClientRect().top);
  });

  test('is a plain line with nothing to show, and ignores data that is not steps', async () => {
    const { page, host } = await plan('', 'no' as unknown as AiPlanStep[]);
    expect(described(host)).toBeUndefined();
    expect(await accessibleNames(page, 'button')).toEqual([]);

    host.steps = [null, 7, { title: 'Real' }] as unknown as AiPlanStep[];
    await settle();
    expect(described(host)).toBe('0 of 1 done');
  });

  test('writes its labels and numbers as asked', async () => {
    const { host } = await plan('progress-label="{done}/{total} erledigt" locale="de-DE" label="Plan"');
    expect(described(host)).toBe('1/3 erledigt');
  });

  test('keeps its rows, stays open and says once that it is done, over a long stream', async () => {
    const { host } = await plan('status="running"', []);
    host.steps = [{ title: 'Step 0', status: 'running' }];
    await settle();
    await click(trigger(host));
    const first = rows(host)[0];
    const said = new Set<string>();
    const fired = vi.fn();
    host.addEventListener('ai-plan-open-change', fired);

    const grown: AiPlanStep[] = [];
    for (let index = 0; index < 300; index += 1) {
      grown.push({ title: `Step ${index}`, status: 'done' });
      host.steps = [...grown];
      if (index % 25 === 0) await settle();
      said.add(announced(host));
    }
    host.status = undefined;
    await settle();

    expect(rows(host)[0]).toBe(first);
    expect(host.open).toBe(true);
    expect(fired).not.toHaveBeenCalled();
    expect([...said]).toEqual(['']);
    expect(announced(host)).toBe('Plan, 300 of 300 done');
  });

  test('passes axe', async () => {
    const running = await plan('open status="running"', steps, '<p>Detail</p>');
    expect(await axeViolations(running.page)).toEqual([]);
    const failed = await plan('open', [{ title: 'a', status: 'error' }]);
    expect(await axeViolations(failed.page)).toEqual([]);
  });
});
