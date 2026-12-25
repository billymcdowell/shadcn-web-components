import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, axeViolations, click, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { AiTestResults, AiTestResult, AiTestSuite } from './index.js';

const suites: AiTestSuite[] = [
  {
    name: 'auth.test.ts',
    tests: [
      { name: 'logs in', status: 'passed', duration: 0.012 },
      { name: 'rejects a bad password', status: 'passed' },
    ],
  },
  {
    name: 'user.test.ts',
    tests: [
      { name: 'creates a user', status: 'passed' },
      { name: 'updates a profile', status: 'failed', error: 'Expected 200, received 500\n<img src=x>' },
      { name: 'deletes a user', status: 'skipped' },
    ],
  },
];

async function render(attributes = '', data: AiTestSuite[] | null = suites) {
  const page = await mount(
    `<div style="width: 360px"><shadcn-ai-test-results ${attributes}></shadcn-ai-test-results></div>`,
  );
  const host = get<AiTestResults>(page, 'shadcn-ai-test-results');
  host.suites = data;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const line = (host: Element) => own(host).querySelector('shadcn-trace-line[part="line"]')!;
const flat = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();
const title = (host: Element) => flat(line(host).querySelector('shadcn-trace-title')!);
const titles = (root: ParentNode) =>
  [...root.querySelectorAll('shadcn-trace-line:not([part]) shadcn-trace-title')].map(flat);
const collapsibles = (host: Element) => [
  ...own(host).querySelectorAll('shadcn-trace-collapsible:not([part="collapsible"])'),
];
const collapsible = (host: Element, starts: string) =>
  collapsibles(host).find((each) =>
    flat(each.querySelector(':scope > shadcn-trace-collapsible-trigger shadcn-trace-title')!).includes(starts),
  )!;
const button = (element: Element) =>
  part<HTMLButtonElement>(get(element, ':scope > shadcn-trace-collapsible-trigger'), 'collapsible-trigger');
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');
const announced = (host: Element) => own(host).querySelector('[role="status"]')!.textContent!.trim();

describe('test results', () => {
  test('counts the tests given, for the run and for each suite', async () => {
    const { host } = await render();
    expect(title(host)).toBe('Ran 5 tests, 1 failed, 1 skipped');
    expect(titles(own(host))).toEqual([
      'auth.test.ts, 2 tests',
      'Passed: logs in',
      'Passed: rejects a bad password',
      'user.test.ts, 3 tests, 1 failed, 1 skipped',
      'Passed: creates a user',
      'Failed: updates a profile',
      'Skipped deletes a user',
    ]);
    expect(line(host).getAttribute('status')).toBe('error');
    expect(own(host).querySelector('shadcn-trace-description')!.textContent).toBe('12ms');
  });

  test('opens on a failure, with the suite that has one', async () => {
    const { page, host } = await render();
    expect(host.open).toBe(true);
    expect(collapsible(host, 'auth').hasAttribute('open')).toBe(false);
    expect(collapsible(host, 'user').hasAttribute('open')).toBe(true);
    expect(collapsible(host, 'updates').hasAttribute('open')).toBe(false);
    expect(await accessibleNames(page, 'button')).toContain('Failed: updates a profile');
  });

  test('stays closed when all pass, and shows one for one', async () => {
    const { host } = await render('', [{ tests: [{ name: 'a', status: 'passed' }] }]);
    expect(host.open).toBe(false);
    expect(title(host)).toBe('Ran 1 test');
    await click(trigger(host));
    expect(titles(own(host))).toEqual(['Passed: a']);
    expect(collapsibles(host)).toEqual([]);
  });

  test('shows an error as text', async () => {
    const { host } = await render();
    await click(button(collapsible(host, 'updates')));
    const content = own(host).querySelector('shadcn-code-block-content')!;
    expect(content.shadowRoot!.querySelector('code')!.textContent).toBe('Expected 200, received 500\n<img src=x>');
    expect(content.shadowRoot!.querySelector('img')).toBeNull();
    expect(content.shadowRoot!.querySelector('pre')!.getAttribute('aria-label')).toBe('Error');
  });

  test('keeps what the reader opened and closed, and lets no inner event out', async () => {
    const { host } = await render();
    const fired = vi.fn();
    host.addEventListener('trace-collapsible-open-change', fired);
    host.addEventListener('ai-test-results-open-change', fired);
    await click(button(collapsible(host, 'auth')));
    await click(button(collapsible(host, 'user')));
    host.suites = structuredClone(suites);
    await settle();
    expect(collapsible(host, 'auth').hasAttribute('open')).toBe(true);
    expect(collapsible(host, 'user').hasAttribute('open')).toBe(false);
    expect(fired).not.toHaveBeenCalled();
  });

  test('does not open again once the reader closed it', async () => {
    const { host } = await render();
    await click(trigger(host));
    host.suites = structuredClone(suites);
    await settle();
    expect(host.open).toBe(false);
  });

  test('says what it is doing without results', async () => {
    const { page, host } = await render('command="pnpm test" status="running"', []);
    expect(title(host)).toBe('Running pnpm test');
    expect(await accessibleNames(page, 'button')).toEqual([]);
    host.status = 'error';
    await settle();
    expect(title(host)).toBe('Failed to run pnpm test');
    host.status = 'pending';
    await settle();
    expect(title(host)).toBe('Waiting to run pnpm test');
  });

  test('spins the running test only while the run goes on', async () => {
    const running: AiTestSuite[] = [{ tests: [{ name: 'a', status: 'running' }, { name: 'b' }] }];
    const { host } = await render('status="running" open', running);
    expect(titles(own(host))).toEqual(['Running: a', 'Waiting: b']);
    expect(own(host).querySelector('shadcn-spinner')).not.toBeNull();
    host.status = undefined;
    await settle();
    expect(titles(own(host))).toEqual(['Waiting: a', 'Waiting: b']);
    expect(own(host).querySelector('shadcn-spinner')).toBeNull();
  });

  test('writes its labels, numbers and times as asked', async () => {
    const tests: AiTestResult[] = Array.from({ length: 1000 }, (_, index) => ({ name: `${index}`, status: 'passed' }));
    const { host } = await render(
      'label="{counts} gelaufen" tests-label="{count} Tests" locale="de-DE" duration="75"',
      [{ tests }],
    );
    expect(title(host)).toBe('1.000 Tests gelaufen');
    expect(own(host).querySelector('shadcn-trace-description')!.textContent).toContain('15');
  });

  test('keeps its rows over a long stream, and says the counts once', async () => {
    const tests: AiTestResult[] = [{ name: 'test 0', status: 'passed' }];
    const { host } = await render('status="running"', [{ name: 'a.test.ts', open: true, tests }]);
    await click(trigger(host));
    const first = own(host).querySelector('shadcn-trace shadcn-trace shadcn-trace-line')!;
    button(collapsible(host, 'a.test.ts')).focus();
    const focused = own(host).activeElement;
    for (let index = 1; index <= 300; index += 1) {
      tests.push({ name: `test ${index}`, status: index === 200 ? 'failed' : 'passed' });
      host.suites = [{ name: 'a.test.ts', open: true, tests: [...tests] }];
      if (index % 25 === 0) await settle();
    }
    await settle();
    expect(own(host).querySelector('shadcn-trace shadcn-trace shadcn-trace-line')).toBe(first);
    expect(own(host).activeElement).toBe(focused);
    expect(host.open).toBe(true);
    expect(announced(host)).toBe('');
    host.status = undefined;
    await settle();
    expect(announced(host)).toBe('Ran 301 tests, 1 failed');
  });

  test('passes axe', async () => {
    const { page, host } = await render();
    await click(button(collapsible(host, 'auth')));
    await click(button(collapsible(host, 'updates')));
    expect(await axeViolations(page)).toEqual([]);
  });
});
