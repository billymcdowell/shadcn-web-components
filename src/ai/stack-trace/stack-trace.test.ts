import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiStackTrace } from './index.js';

const stack = `TypeError: Cannot read properties of undefined (reading 'total')
    at formatInvoice (app/lib/billing.ts:42:31)
    at InvoiceRow (app/components/invoice-row.tsx:18:12)
    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:14985:18)
    at beginWork (node_modules/react-dom/cjs/react-dom.development.js:19049:16)`;

async function render(attributes = '', value = stack) {
  const page = await mount(
    `<div style="width: 360px"><shadcn-ai-stack-trace ${attributes}></shadcn-ai-stack-trace></div>`,
  );
  const host = get<AiStackTrace>(page, 'shadcn-ai-stack-trace');
  host.stack = value;
  await settle();
  return { page, host };
}

const own = (host: Element) => host.shadowRoot!;
const line = (host: Element) => own(host).querySelector('shadcn-trace-line[part="line"]')!;
const title = (host: Element) =>
  line(host).querySelector('shadcn-trace-title')!.textContent!.replace(/\s+/g, ' ').trim();
const appButtons = (host: Element) => [...own(host).querySelectorAll<HTMLButtonElement>('shadcn-trace > button')];
const folded = (host: Element) => own(host).querySelector('shadcn-trace-collapsible:not([part])')!;
const foldTrigger = (host: Element) =>
  part<HTMLButtonElement>(get(folded(host), 'shadcn-trace-collapsible-trigger'), 'collapsible-trigger');
const trigger = (host: Element) => part<HTMLButtonElement>(part(host, 'trigger'), 'collapsible-trigger');

describe('a stack trace', () => {
  test('has the error as its title, and the frames under it', async () => {
    const { page, host } = await render('open');
    expect(title(host)).toBe("Failed: TypeError: Cannot read properties of undefined (reading 'total')");
    expect(line(host).getAttribute('status')).toBe('error');
    expect(part(host, 'message').textContent).toBe(stack.split('\n')[0]);
    expect(await accessibleNames(page, 'button')).toEqual([
      title(host),
      'formatInvoice in app/lib/billing.ts:42',
      'InvoiceRow in app/components/invoice-row.tsx:18',
      '2 framework frames',
    ]);
  });

  test('folds the framework frames, and keeps them as they were', async () => {
    const { host } = await render('open');
    const leaked = vi.fn();
    host.addEventListener('trace-collapsible-open-change', leaked);
    host.addEventListener('ai-stack-trace-open-change', leaked);
    await click(foldTrigger(host));
    expect(folded(host).hasAttribute('open')).toBe(true);
    expect([...folded(host).querySelectorAll('li')].map((item) => item.textContent)).toEqual(
      stack
        .split('\n')
        .slice(3)
        .map((each) => each.trim()),
    );
    expect(leaked).not.toHaveBeenCalled();
  });

  test('tells the page which frame was pressed, by pointer or keyboard', async () => {
    const { host } = await render('open');
    const fired = vi.fn();
    document.body.addEventListener('ai-stack-trace-frame-click', (event) => fired((event as CustomEvent).detail), {
      once: true,
    });
    await click(appButtons(host)[0]);
    expect(fired).toHaveBeenLastCalledWith({
      raw: 'at formatInvoice (app/lib/billing.ts:42:31)',
      functionName: 'formatInvoice',
      file: 'app/lib/billing.ts',
      line: 42,
      column: 31,
      internal: false,
    });

    const again = vi.fn();
    host.addEventListener('ai-stack-trace-frame-click', again);
    appButtons(host)[1].focus();
    await press('{Enter}');
    expect(again).toHaveBeenCalledTimes(1);
  });

  test('takes the message from the page for a stack without one', async () => {
    const { host } = await render('open', 'formatInvoice@http://localhost/billing.ts:42:31');
    expect(title(host)).toBe('Failed');
    host.error = 'TypeError: x is undefined';
    await settle();
    expect(title(host)).toBe('Failed: TypeError: x is undefined');
    expect(part(host, 'message').textContent).toBe('TypeError: x is undefined');
    expect(appButtons(host).length).toBe(1);
  });

  test('shows a stack it cannot read as it came', async () => {
    const raw = 'Traceback (most recent call last):\n  File "seed.py", line 4\n<img src=x onerror=alert(1)>';
    const { host } = await render('open', raw);
    const content = own(host).querySelector('shadcn-code-block-content')!;
    await settle();
    expect(content.shadowRoot!.querySelector('code')!.textContent).toBe(raw);
    expect(content.shadowRoot!.querySelector('img')).toBeNull();
    expect(content.shadowRoot!.querySelector('pre')!.getAttribute('aria-label')).toBe('Stack trace');
    expect(appButtons(host)).toEqual([]);
  });

  test('is titled by the message the page gives when no frame can be read', async () => {
    const { host } = await render('error="Error: offline"', 'Traceback (most recent call last):');
    expect(title(host)).toBe('Failed: Error: offline');
  });

  test('is a plain line with neither, and opens into a message alone', async () => {
    const { page, host } = await render('', '');
    expect(await accessibleNames(page, 'button')).toEqual([]);
    host.error = 'Error: offline';
    host.open = true;
    await settle();
    expect(part(host, 'message').textContent).toBe('Error: offline');
  });

  test('stays left to right in a right-to-left page', async () => {
    const { host } = await render('open dir="rtl"');
    for (const element of [part(host, 'message'), appButtons(host)[0].querySelector('shadcn-trace-title')!]) {
      expect(getComputedStyle(element).direction).toBe('ltr');
    }
  });

  test('writes its labels and numbers as asked', async () => {
    const many = ['Error: x', ...Array.from({ length: 1000 }, (_, index) => `at f (node:x:${index}:1)`)];
    const { host } = await render(
      'open label="Fehler: {error}" framework-label="{count} Frames" locale="de-DE"',
      many.join('\n'),
    );
    expect(title(host)).toBe('Fehler: Error: x');
    expect(folded(host).querySelector('shadcn-trace-title')!.textContent).toBe('1.000 Frames');
  });

  test('keeps its rows, focus and what the reader opened while a stack streams in', async () => {
    let value = 'Error: deep\n    at first (app/a.ts:1:1)\n    at lib (node_modules/l.js:1:1)';
    const { host } = await render('', value);
    await click(trigger(host));
    await click(foldTrigger(host));
    const first = appButtons(host)[0];
    first.focus();
    for (let index = 0; index < 300; index += 1) {
      value += `\n    at f${index} (${index % 2 ? 'app' : 'node_modules'}/b.ts:${index + 1}:1)`;
      host.stack = value;
      if (index % 25 === 0) await settle();
    }
    await settle();
    expect(appButtons(host)[0]).toBe(first);
    expect(own(host).activeElement).toBe(first);
    expect(host.open).toBe(true);
    expect(folded(host).hasAttribute('open')).toBe(true);
    expect(appButtons(host).length).toBe(151);
    expect(own(host).querySelector('[role="status"]')!.textContent).toBe('');
  });

  test('passes axe', async () => {
    const { page, host } = await render('open');
    await click(foldTrigger(host));
    expect(await axeViolations(page)).toEqual([]);
  });
});
