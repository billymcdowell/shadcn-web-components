import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Chart } from './index.js';

// What an app without the optional peer gets from its `import('chart.js')`.
vi.mock('chart.js', () => {
  throw new Error("Cannot find module 'chart.js'");
});

describe('shadcn-chart without Chart.js', () => {
  test('says so in the console and shows the data as a table', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = await mount('<div style="width:400px"><shadcn-chart aria-label="Visitors"></shadcn-chart></div>');
    const chart = get<Chart>(page, 'shadcn-chart');
    chart.data = { labels: ['January'], datasets: [{ label: 'Desktop', data: [186] }] };
    await chart.updateComplete;
    await settle();

    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0][0])).toContain('needs Chart.js');
    expect(String(error.mock.calls[0][0])).toContain('npm install chart.js');
    expect(chart.chart).toBeUndefined();
    expect(chart.shadowRoot!.querySelector('canvas')).toBeNull();
    expect(part(chart, 'table').getBoundingClientRect().width).toBeGreaterThan(300);
    expect(await accessibleNames(page, 'table')).toEqual(['Visitors']);
    error.mockRestore();
  });

  test('says nothing while there is nothing to draw', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await mount('<shadcn-chart></shadcn-chart>');
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
