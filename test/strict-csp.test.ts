import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import type { Chart } from '../src/components/chart/index.ts';
import { toast } from '../src/components/toast/index.ts';
import { get, mount, settle } from './helpers.ts';

// Globs, so that a new component is covered without editing this file.
import.meta.glob(['../src/components/*/index.ts', '../src/ai/*/index.ts'], { eager: true });
const demos = import.meta.glob<string>(['../src/components/*/demo.html', '../src/ai/*/demo.html'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** What a demo writes for itself is the page's business, and the policy would block it. */
const withoutOwnStyles = (demo: string) => demo.replaceAll(/\sstyle="[^"]*"/g, '').replaceAll(/<style>.*?<\/style>/gs, '');

const blocked: string[] = [];

describe("a page with the policy style-src 'self'", () => {
  beforeAll(() => {
    // It counts from now on, so it stops nothing the test runner has added.
    const policy = document.createElement('meta');
    policy.httpEquiv = 'Content-Security-Policy';
    policy.content = "style-src 'self' 'report-sample'";
    document.head.append(policy);
    document.addEventListener('securitypolicyviolation', (event) => {
      blocked.push(`${event.effectiveDirective}: ${event.sample}`);
    });
  });

  afterEach(() => {
    blocked.length = 0;
  });

  test('has the policy in force', async () => {
    const page = await mount('<p>Text</p>');

    page.querySelector('p')!.setAttribute('style', 'color: red');

    await expect.poll(() => blocked).toHaveLength(1);
    expect(getComputedStyle(page.querySelector('p')!).color).not.toBe('rgb(255, 0, 0)');
  });

  test.each(Object.entries(demos).map(([path, demo]) => [path.split('/').slice(-2)[0], demo]))(
    'blocks nothing %s needs',
    async (_name, demo) => {
      await mount(withoutOwnStyles(demo));
      await settle();

      expect(blocked).toEqual([]);
    },
  );

  test('blocks nothing the legend of a chart with data needs', async () => {
    const page = await mount('<shadcn-chart><shadcn-chart-legend></shadcn-chart-legend></shadcn-chart>');
    const chart = get<Chart>(page, 'shadcn-chart');

    chart.config = { desktop: { label: 'Desktop', color: 'rgb(255, 0, 0)' } };
    chart.data = { labels: ['May', 'June'], datasets: [{ key: 'desktop', data: [1, 2] }] };
    await settle();

    const swatch = get(chart.shadowRoot!, '[part~="legend-item"] .swatch');
    expect(getComputedStyle(swatch).backgroundColor).toBe('rgb(255, 0, 0)');
    expect(blocked).toEqual([]);
  });

  test('blocks nothing an open toast needs', async () => {
    const page = await mount('<shadcn-toaster></shadcn-toaster>');

    toast('Saved', { duration: Infinity });
    toast('Sent', { duration: Infinity });
    await settle();

    expect(get(page, 'shadcn-toaster').shadowRoot!.querySelectorAll('shadcn-toast')).toHaveLength(2);
    expect(blocked).toEqual([]);
  });
});
