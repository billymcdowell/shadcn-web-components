import { html } from 'lit';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import './index.js';
import type { Chart, ChartConfig, ChartTooltip, ShadcnChartData } from './index.js';

const visitors = (): ShadcnChartData => ({
  labels: ['January', 'February', 'March'],
  datasets: [
    { key: 'desktop', data: [186, 305, 1237] },
    { key: 'mobile', data: [80, 200, 120] },
  ],
});

const config: ChartConfig = {
  desktop: { label: 'Desktop', color: 'rgb(200, 0, 0)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
};

async function setup(
  {
    attributes = '',
    children = '',
    width = 400,
    data = visitors() as Chart['data'],
    options = {},
    settings = config,
  } = {},
) {
  const page = await mount(
    `<div style="width:${width}px"><shadcn-chart aria-label="Visitors" ${attributes}>${children}</shadcn-chart></div>`,
  );
  const chart = get<Chart>(page, 'shadcn-chart');
  chart.config = settings;
  chart.options = options;
  chart.data = data;
  await chart.updateComplete;
  await settle();
  return { page, chart, box: page.firstElementChild as HTMLElement };
}

/** The colour a CSS value stands for inside `element`. */
function color(value: string, element: Element = document.body): string {
  const probe = document.createElement('span');
  probe.style.color = value;
  element.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  return computed;
}

const canvas = (chart: Chart) => part<HTMLCanvasElement>(chart, 'canvas');
const tooltip = (chart: Chart) => chart.shadowRoot!.querySelector<HTMLElement>('[part~="tooltip"]');
const legend = (chart: Chart) =>
  [...chart.shadowRoot!.querySelectorAll('[part~="legend-item"]')].map((item) => item.textContent!.trim());
const status = (chart: Chart) => chart.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();
const fill = (chart: Chart, dataset: number) => chart.chart!.data.datasets[dataset].backgroundColor;
const cells = (chart: Chart) =>
  [...chart.shadowRoot!.querySelectorAll('tr')].map((row) => [...row.children].map((cell) => cell.textContent!.trim()));

/** The options Chart.js drew a scale with, loosely typed: they differ by kind of scale. */
const scale = (chart: Chart, id: 'x' | 'y') =>
  chart.chart!.options.scales![id] as unknown as { border: { display?: boolean; dash?: number[] } };

/** Puts the real pointer on a value's mark. */
async function hover(chart: Chart, dataset: number, index: number) {
  await vi.waitFor(() => expect(chart.chart).toBeDefined());
  chart.chart!.options.animation = false;
  chart.chart!.update('none');
  const mark = chart.chart!.getDatasetMeta(dataset).data[index].tooltipPosition(true) as { x: number; y: number };
  const box = canvas(chart).getBoundingClientRect();
  await movePointer(box.x + mark.x, box.y + mark.y);
  await movePointer(box.x + mark.x + 1, box.y + mark.y);
  await settle();
}

describe('shadcn-chart', () => {
  test('draws the data with the config colours and the theme', async () => {
    const { chart } = await setup();
    expect(chart.chart!.config).toHaveProperty('type', 'bar');
    expect(fill(chart, 0)).toBe('rgb(200, 0, 0)');
    expect(fill(chart, 1)).toBe(color('var(--chart-2)'));
    expect((chart.data as ShadcnChartData).datasets[0]).not.toHaveProperty('backgroundColor');
  });

  test('without a config the series take the theme colours in turn', async () => {
    const { chart } = await setup({ settings: {} });
    expect(fill(chart, 0)).toBe(color('var(--chart-1)'));
    expect(fill(chart, 1)).toBe(color('var(--chart-2)'));
  });

  test('rows are drawn as the datasets the config names', async () => {
    const rows = [
      { month: 'January', desktop: 186, mobile: 80, tablet: 5 },
      { month: 'February', desktop: 305, mobile: 200, tablet: 6 },
    ];
    const { chart } = await setup({ data: rows });

    expect(cells(chart)).toEqual([
      ['Category', 'Desktop', 'Mobile'],
      ['January', '186', '80'],
      ['February', '305', '200'],
    ]);
    expect(fill(chart, 0)).toBe('rgb(200, 0, 0)');

    chart.config = {};
    await chart.updateComplete;
    expect(cells(chart)[1]).toEqual(['January', '186', '80', '5']);
  });

  test('the rows of a pie name its slices', async () => {
    const { chart } = await setup({
      attributes: 'type="pie"',
      data: [
        { browser: 'chrome', visitors: 275, fill: 'var(--color-chrome)' },
        { browser: 'safari', visitors: 200, fill: 'var(--color-safari)' },
      ],
      settings: { visitors: { label: 'Visitors' }, chrome: { label: 'Chrome', color: 'rgb(9, 9, 9)' }, safari: { label: 'Safari' } },
    });

    expect(fill(chart, 0)).toEqual(['rgb(9, 9, 9)', color('var(--chart-2)')]);
    expect(cells(chart)).toEqual([['Category', 'Visitors'], ['Chrome', '275'], ['Safari', '200']]);
  });

  test("a dataset's own colour wins, and may be a variable", async () => {
    const data = visitors();
    data.datasets[0].backgroundColor = 'var(--color-mobile)';
    data.datasets[1].backgroundColor = 'rgb(1, 2, 3)';
    const { chart } = await setup({ data });
    expect(fill(chart, 0)).toBe(color('var(--chart-2)'));
    expect(fill(chart, 1)).toBe('rgb(1, 2, 3)');
  });

  test('draws its labels again when their font loads late or changes', async () => {
    const options = { animation: false } as const;
    document.documentElement.style.setProperty('--font-sans', '"Late Arrival", monospace');
    const sheet = document.createElement('style');
    onTestFinished(() => {
      document.documentElement.style.removeProperty('--font-sans');
      sheet.remove();
    });
    const { chart } = await setup({ options });
    const picture = (each: Chart) => part<HTMLCanvasElement>(each, 'canvas').toDataURL();
    const before = picture(chart);
    const axis = chart.chart!.scales.y.width;

    const file = new URL('../../../node_modules/storybook/assets/browser/nunito-sans-bold.woff2', import.meta.url).href;
    sheet.textContent = `@font-face { font-family: "Late Arrival"; src: url("${file}"); }`;
    document.head.append(sheet);
    expect(await document.fonts.load('12px "Late Arrival"', '0')).toHaveLength(1);
    await vi.waitFor(() => expect(picture(chart)).not.toBe(before));

    // The same as a chart that had the font from the start, with room for its letters.
    const { chart: fresh } = await setup({ options });
    expect(chart.chart!.scales.y.width).toBe(fresh.chart!.scales.y.width);
    expect(chart.chart!.scales.y.width).not.toBe(axis);
    expect(picture(chart)).toBe(picture(fresh));

    document.documentElement.style.setProperty('--font-sans', 'monospace');
    await vi.waitFor(() => expect(picture(chart)).toBe(before));
  });

  test('labels and grid are the theme colours, and follow a change of theme on screen', async () => {
    const themed: ChartConfig = {
      desktop: { label: 'Desktop', theme: { light: 'rgb(255, 0, 0)', dark: 'rgb(0, 0, 255)' } },
    };
    const { chart, box } = await setup({ settings: themed });
    const ticks = () => chart.chart!.options.scales!.x!.ticks!.color;
    const light = color('var(--muted-foreground)');
    expect(ticks()).toBe(light);
    expect(fill(chart, 0)).toBe('rgb(255, 0, 0)');

    // On an element around it, not on the page.
    box.className = 'dark';
    await vi.waitFor(() => expect(fill(chart, 0)).toBe('rgb(0, 0, 255)'));
    expect(ticks()).toBe(color('var(--muted-foreground)', box));
    expect(ticks()).not.toBe(light);

    box.className = '';
    await vi.waitFor(() => expect(ticks()).toBe(light));
  });

  test('has no axis lines, rounded bars and small muted labels', async () => {
    const { chart } = await setup();
    const { scales, elements } = chart.chart!.options;
    expect(scale(chart, 'x').border.display).toBe(false);
    expect(scale(chart, 'y').border.display).toBe(false);
    expect(scales!.x!.grid!.display).toBe(false);
    expect(elements!.bar!.borderRadius).toBe(4);
    expect(chart.chart!.options.font).toMatchObject({ size: 12 });
  });

  test('grid can be dashed or left out', async () => {
    const { chart } = await setup({ attributes: 'grid="dashed"' });
    expect(scale(chart, 'y').border.dash).toEqual([4, 4]);
    chart.grid = 'none';
    await chart.updateComplete;
    expect(chart.chart!.options.scales!.y!.grid!.display).toBe(false);
  });

  test("the page's options go on top of the look, object by object", async () => {
    const { chart } = await setup({ options: { scales: { y: { max: 2000 } }, plugins: {} } });
    expect(chart.chart!.scales.y.max).toBe(2000);
    expect(scale(chart, 'y').border.display).toBe(false);
  });

  test('is an image with a name and a description, and the data is a table', async () => {
    const { page, chart } = await setup();
    const image = (await accessibleNodes(page)).find((node) => node.role === 'image' || node.role === 'img');
    expect(image?.name).toBe('Visitors');
    expect(image?.description).toBe('Series: Desktop, Mobile. Values: 3.');
    expect(await accessibleNames(page, 'table')).toEqual(['Visitors']);
    expect(cells(chart)).toEqual([
      ['Category', 'Desktop', 'Mobile'],
      ['January', '186', '80'],
      ['February', '305', '200'],
      ['March', (1237).toLocaleString(), '120'],
    ]);

    chart.setAttribute('aria-description', 'March was the busiest month.');
    await settle();
    const described = (await accessibleNodes(page)).find((node) => node.role === 'image' || node.role === 'img');
    expect(described?.description).toBe('March was the busiest month.');
  });

  test('the table is out of sight until asked for', async () => {
    const { chart } = await setup();
    const table = () => part(chart, 'table').getBoundingClientRect();
    expect(chart.getBoundingClientRect().height).toBeCloseTo(225, 0);
    chart.showData = true;
    await chart.updateComplete;
    expect(table().width).toBeGreaterThan(300);
    expect(chart.getBoundingClientRect().height).toBeGreaterThan(300);
  });

  test('keeps its ratio and follows the width of its box', async () => {
    const { chart, box } = await setup();
    const size = () => [canvas(chart).getBoundingClientRect().width, chart.getBoundingClientRect().height];
    await vi.waitFor(() => expect(size()[0]).toBe(400));
    expect(size()[1]).toBeCloseTo(225, 0);
    box.style.width = '200px';
    await vi.waitFor(() => expect(size()[0]).toBe(200));
    expect(size()[1]).toBeCloseTo(112.5, 0);
    box.style.width = '600px';
    await vi.waitFor(() => expect(size()[0]).toBe(600));
  });

  test('is its size before there is anything to draw, and --chart-height sets it', async () => {
    const page = await mount('<div style="width:320px"><shadcn-chart></shadcn-chart></div>');
    const chart = get<Chart>(page, 'shadcn-chart');
    expect(chart.getBoundingClientRect().height).toBe(180);
    chart.data = visitors();
    expect(chart.getBoundingClientRect().height).toBe(180);
    await chart.updateComplete;
    await settle();
    expect(chart.getBoundingClientRect().height).toBe(180);
    chart.style.setProperty('--chart-height', '10rem');
    expect(chart.getBoundingClientRect().height).toBe(160);
  });

  test('a height does not widen the grid it is in', async () => {
    const page = await mount('<div style="display:grid;width:200px"><div><shadcn-chart style="--chart-height: 20rem"></shadcn-chart></div></div>');
    const chart = get<Chart>(page, 'shadcn-chart');
    chart.data = visitors();
    await settle();

    expect(chart.getBoundingClientRect().width).toBe(200);
    expect(chart.getBoundingClientRect().height).toBe(320);
  });

  test('a legend names the series', async () => {
    const { chart } = await setup({ children: '' });
    expect(legend(chart)).toEqual(['Desktop', 'Mobile']);
    const items = part(chart, 'legend').getBoundingClientRect();
    expect(items.top).toBeGreaterThanOrEqual(canvas(chart).getBoundingClientRect().bottom);
  });

  test('a legend element places the legend and can show icons', async () => {
    const { chart } = await setup({
      children: '<shadcn-chart-legend vertical-align="top"></shadcn-chart-legend>',
      settings: { ...config, desktop: { label: 'Desktop', icon: html`<svg class="icon" viewBox="0 0 2 2"></svg>` } },
    });
    expect(part(chart, 'legend').getBoundingClientRect().bottom).toBeLessThanOrEqual(
      canvas(chart).getBoundingClientRect().top,
    );
    expect(chart.shadowRoot!.querySelectorAll('[part~="legend"] svg.icon')).toHaveLength(1);
    get(chart, 'shadcn-chart-legend').setAttribute('hide-icon', '');
    await settle();
    expect(chart.shadowRoot!.querySelectorAll('[part~="legend"] svg.icon')).toHaveLength(0);
  });

  test('the legend can be turned off', async () => {
    const { chart } = await setup({ options: { plugins: { legend: { display: false } } } });
    expect(legend(chart)).toEqual([]);
  });

  test('the pointer shows a tooltip for the category under it', async () => {
    const { chart } = await setup();
    await hover(chart, 0, 1);
    await vi.waitFor(() => expect(tooltip(chart)?.textContent).toContain('February'));
    expect(tooltip(chart)!.textContent!.replace(/\s+/g, ' ')).toContain('Desktop 305');
    expect(tooltip(chart)!.textContent!.replace(/\s+/g, ' ')).toContain('Mobile 200');
    expect(tooltip(chart)!.querySelectorAll('[part~="indicator"]')).toHaveLength(2);
    // Said by the live region for the keyboard only.
    expect(status(chart)).toBe('');
    await movePointer(0, 0);
    await vi.waitFor(() => expect(tooltip(chart)).toBeNull());
  });

  test('a tooltip element sets the indicator, hides parts and formats', async () => {
    const { chart } = await setup({
      children: '<shadcn-chart-tooltip indicator="dashed" hide-label></shadcn-chart-tooltip>',
    });
    await hover(chart, 0, 1);
    await vi.waitFor(() => expect(tooltip(chart)).not.toBeNull());
    expect(tooltip(chart)!.textContent).not.toContain('February');
    expect(get(tooltip(chart)!, '[part~="indicator"]').className).toContain('dashed');

    const options = get<ChartTooltip>(chart, 'shadcn-chart-tooltip');
    options.hideLabel = false;
    options.hideIndicator = true;
    options.formatter = (value, name) => html`<b>${name}: ${value} visits</b>`;
    options.labelFormatter = (label) => `In ${label}`;
    await settle();
    expect(tooltip(chart)!.textContent).toContain('In February');
    expect(tooltip(chart)!.textContent).toContain('Desktop: 305 visits');
    expect(tooltip(chart)!.querySelector('[part~="indicator"]')).toBeNull();
  });

  test('the arrow keys read the values, with the tooltip following', async () => {
    const { page, chart } = await setup();
    // Somewhere for Tab to go: Firefox may go round to the chart again.
    page.append(document.createElement('button'));
    await press('{Tab}');
    expect(status(chart)).toBe('January: Desktop 186, Mobile 80');
    expect(tooltip(chart)!.textContent).toContain('January');
    expect(await accessibleNames(page, 'application')).toEqual(['Visitors: data points. Use the arrow keys.']);

    await press('{ArrowRight}');
    expect(status(chart)).toBe('February: Desktop 305, Mobile 200');
    expect(tooltip(chart)!.textContent).toContain('February');
    await press('{End}');
    expect(status(chart)).toContain('March');
    await press('{ArrowRight}');
    expect(status(chart)).toContain('March');
    await press('{Home}');
    expect(status(chart)).toContain('January');
    await press('{Escape}');
    expect(tooltip(chart)).toBeNull();
    await press('{ArrowRight}');
    expect(tooltip(chart)!.textContent).toContain('February');
    await press('{Tab}');
    expect(document.activeElement!.localName).toBe('button');
    expect(tooltip(chart)).toBeNull();
  });

  test('only the point being read is marked', async () => {
    const { chart } = await setup({ attributes: 'type="line"' });
    const radii = () =>
      chart.chart!.getDatasetMeta(0).data.map((point) => (point.options as unknown as { radius: number }).radius);
    // Once the chart has animated in, and faster than a mark could ease in or out.
    await new Promise((resolve) => setTimeout(resolve, 1300));
    await userEvent.keyboard('{Tab}{ArrowRight}{ArrowRight}');
    await vi.waitFor(() => expect(radii()).toEqual([0, 0, 4]), { timeout: 3000 });
    await press('{Escape}');
    await vi.waitFor(() => expect(radii()).toEqual([0, 0, 0]));
  });

  test('right to left, the chart and the keys run the other way', async () => {
    document.documentElement.dir = 'rtl';
    const { chart } = await setup();
    expect(chart.chart!.options.scales!.x!.reverse).toBe(true);
    await press('{Tab}');
    await press('{ArrowLeft}');
    expect(status(chart)).toContain('February');
  });

  test('a pie names and colours each slice', async () => {
    const { chart } = await setup({
      attributes: 'type="pie"',
      data: { labels: ['chrome', 'safari'], datasets: [{ label: 'Visitors', data: [275, 200] }] },
      settings: { chrome: { label: 'Chrome', color: 'rgb(9, 9, 9)' }, safari: { label: 'Safari' } },
    });
    expect(fill(chart, 0)).toEqual(['rgb(9, 9, 9)', color('var(--chart-2)')]);
    expect(legend(chart)).toEqual(['Chrome', 'Safari']);
    expect(chart.chart!.scales).toEqual({});
    expect(cells(chart)[1]).toEqual(['Chrome', '275']);
    await press('{Tab}');
    await press('{ArrowRight}');
    expect(status(chart)).toBe('Safari: Visitors 200');
  });

  test('an area is a filled line, and a radial chart a ring for each slice', async () => {
    const { chart } = await setup({ attributes: 'type="area"' });
    expect(chart.chart!.config).toHaveProperty('type', 'line');
    expect(chart.chart!.data.datasets[0]).toHaveProperty('fill', 'origin');

    chart.type = 'radial';
    await chart.updateComplete;
    await settle();
    expect(chart.chart!.config).toHaveProperty('type', 'doughnut');
    // A ring for each value, each followed by the gap to the next.
    expect(chart.chart!.data.datasets.map((dataset) => dataset.data)).toEqual([
      [186, 1051],
      [1],
      [305, 932],
      [1],
      [1237, 0],
      [1],
    ]);
    await press('{Tab}');
    await press('{ArrowRight}');
    expect(status(chart)).toBe('February: Desktop 305');
    expect(tooltip(chart)!.textContent!.replace(/\s+/g, ' ')).toContain('February 305');
  });

  test.each(['line', 'radar', 'doughnut', 'polarArea', 'scatter', 'bubble'] as const)(
    'draws a %s chart',
    async (type) => {
      const errors = vi.spyOn(console, 'error');
      const points = type === 'scatter' || type === 'bubble';
      const { chart } = await setup({
        attributes: `type="${type}"`,
        data: points ? { datasets: [{ label: 'Points', data: [{ x: 1, y: 2, r: 3 }] }] } : visitors(),
      });
      expect(chart.chart!.getDatasetMeta(0).data.length).toBeGreaterThan(0);
      await press('{Tab}');
      expect(status(chart)).not.toBe('');
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
    },
  );

  test('says when there is no data, and draws once there is', async () => {
    const { chart } = await setup({ data: { datasets: [] }, attributes: 'empty-message="Nothing yet"' });
    expect(chart.chart).toBeUndefined();
    expect(chart.shadowRoot!.textContent).toContain('Nothing yet');
    chart.data = visitors();
    await chart.updateComplete;
    expect(chart.chart).toBeDefined();
  });

  test('a chart off the page is destroyed, and made again when it returns', async () => {
    const { chart, box } = await setup();
    const first = chart.chart!;
    const destroy = vi.spyOn(first, 'destroy');
    chart.remove();
    expect(destroy).toHaveBeenCalled();
    expect(chart.chart).toBeUndefined();
    box.append(chart);
    await chart.updateComplete;
    await vi.waitFor(() => expect(chart.chart).toBeDefined());
  });

  test('works inside a parent that hides overflow, with the tooltip in view', async () => {
    const { chart, box } = await setup();
    box.style.overflow = 'hidden';
    await hover(chart, 0, 2);
    await vi.waitFor(() => expect(tooltip(chart)).not.toBeNull());
    const outer = box.getBoundingClientRect();
    await vi.waitFor(() => {
      const shown = tooltip(chart)!.getBoundingClientRect();
      expect(shown.right).toBeLessThanOrEqual(outer.right);
      expect(shown.left).toBeGreaterThanOrEqual(outer.left);
    });
  });

  test('has no axe violations', async () => {
    const { page, chart } = await setup();
    chart.showData = true;
    await settle();
    expect(await axeViolations(page)).toEqual([]);
    chart.showData = false;
    await press('{Tab}');
    expect(await axeViolations(page)).toEqual([]);
  });
});
