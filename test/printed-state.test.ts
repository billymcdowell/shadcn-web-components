import { expect, test } from 'vitest';
import type { Chart } from '../src/components/chart/index.ts';
import { get, mount } from './helpers.ts';

import.meta.glob('../src/components/*/index.ts', { eager: true });

const printed = (host: Element, selector: string) =>
  getComputedStyle(get(host.shadowRoot!, selector)).getPropertyValue('print-color-adjust');

/** A printer drops backgrounds by default, and would print a ticked box like an empty one. */
test.each([
  ['a ticked checkbox', '<shadcn-checkbox checked label="Terms"></shadcn-checkbox>', 'shadcn-checkbox', '.box'],
  [
    'a chosen radio',
    '<shadcn-radio-group value="a"><shadcn-radio value="a">A</shadcn-radio></shadcn-radio-group>',
    'shadcn-radio',
    '.box',
  ],
  ['a switch that is on', '<shadcn-switch checked label="Email"></shadcn-switch>', 'shadcn-switch', '.box'],
  ['a pressed toggle', '<shadcn-toggle pressed>Bold</shadcn-toggle>', 'shadcn-toggle', 'button'],
  ['progress', '<shadcn-progress value="40"></shadcn-progress>', 'shadcn-progress', '[part="indicator"]'],
  ['a slider', '<shadcn-slider value="40"></shadcn-slider>', 'shadcn-slider', '[part="range"]'],
  [
    'a chosen day',
    '<shadcn-calendar mode="single" value="2026-12-10"></shadcn-calendar>',
    'shadcn-calendar',
    '[part~="day-selected"]',
  ],
  [
    'the days of a range',
    '<shadcn-calendar mode="range" value="2026-12-10/2026-12-14"></shadcn-calendar>',
    'shadcn-calendar',
    '[part~="day-range-middle"]',
  ],
  [
    "a questionnaire's answer",
    '<shadcn-questionnaire-choice value="a">A</shadcn-questionnaire-choice>',
    'shadcn-questionnaire-choice',
    '[part="choice-indicator"]',
  ],
])('%s prints with the background that shows it', async (_name, markup, host, selector) => {
  const page = await mount(markup);

  expect(printed(get(page, host), selector)).toBe('exact');
});

test("a chart's legend prints with the colours of its series", async () => {
  const page = await mount('<shadcn-chart><shadcn-chart-legend></shadcn-chart-legend></shadcn-chart>');
  const chart = get<Chart>(page, 'shadcn-chart');
  chart.config = { a: { label: 'A', color: 'rgb(255, 0, 0)' } };
  chart.data = { labels: ['May'], datasets: [{ key: 'a', data: [1] }] };
  await expect.poll(() => chart.shadowRoot!.querySelector('.swatch')).toBeTruthy();

  expect(printed(chart, '.swatch')).toBe('exact');
});

/** Printed exactly, the light text of a dark page would be lost on the paper. */
test('leaves the text beside a bar to the printer', async () => {
  const page = await mount(
    '<shadcn-progress value="40"><shadcn-progress-label>Uploading</shadcn-progress-label></shadcn-progress>',
  );

  expect(getComputedStyle(get(page, 'shadcn-progress-label')).getPropertyValue('print-color-adjust')).toBe('economy');
});
