import { commands } from 'vitest/browser';
import { describe, expect, test } from 'vitest';
import { get, mount, settle } from '../../../test/helpers.js';
import './index.js';
import type { Chart } from './index.js';

describe('shadcn-chart with reduced motion', () => {
  test('does not animate in', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount('<div style="width:400px"><shadcn-chart></shadcn-chart></div>');
    const chart = get<Chart>(page, 'shadcn-chart');
    chart.data = { labels: ['January'], datasets: [{ label: 'Desktop', data: [186] }] };
    await chart.updateComplete;
    await settle();
    expect(chart.chart!.options.animation).toBe(false);
  });
});
