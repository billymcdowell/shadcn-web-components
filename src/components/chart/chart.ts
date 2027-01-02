import type { ActiveElement, Chart as ChartJS, ChartOptions, Plugin, TooltipModel } from 'chart.js';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { NamingController, textOf } from '../_internal/naming.js';
import {
  categoryOf,
  colorProperty,
  formatValue,
  fromRows,
  isSegmented,
  segmentOf,
  seriesOf,
  type ChartConfig,
  type ChartKind,
  type ChartSeriesConfig,
  type ShadcnChartData,
} from './config.js';
import { planChart, stopsOf, type ChartGrid, type ChartStop } from './options.js';
import { lettersWidth, probeStyles, readPalette, resolveColor, watch, type ChartPalette } from './theme.js';

export type { ChartData, ChartOptions, ChartType } from 'chart.js';

export type ChartIndicator = 'dot' | 'line' | 'dashed';

/** One value as the tooltip shows it. */
export interface ChartTooltipItem {
  /** The config key of the series or slice. */
  key: string;
  name: string;
  value: unknown;
  /** A CSS colour. */
  color: string;
}

export type ChartTooltipFormatter = (value: unknown, name: string, item: ChartTooltipItem) => unknown;
export type ChartTooltipLabelFormatter = (label: string, items: ChartTooltipItem[]) => unknown;

interface Tooltip {
  title: string;
  items: (ChartTooltipItem & { text: string; icon?: ChartSeriesConfig['icon'] })[];
  x: number;
  y: number;
}

let library: Promise<typeof ChartJS> | undefined;

const missing = (error: unknown): never => {
  throw error;
};

// The `try` is how webpack and esbuild know that the package may be missing.
// Without it, an app that only imports the library fails to build without Chart.js.
async function importChartJs() {
  try {
    return await import('chart.js');
  } catch (error) {
    return missing(error);
  }
}

/** Chart.js is an optional peer, so it is asked for only once there is a chart to draw. */
function loadChartJs(): Promise<typeof ChartJS> {
  library ??= importChartJs().then((chartJs) => {
    chartJs.Chart.register(
      chartJs.ArcElement,
      chartJs.BarController,
      chartJs.BarElement,
      chartJs.BubbleController,
      chartJs.CategoryScale,
      chartJs.DoughnutController,
      chartJs.Filler,
      chartJs.LineController,
      chartJs.LineElement,
      chartJs.LinearScale,
      chartJs.PieController,
      chartJs.PointElement,
      chartJs.PolarAreaController,
      chartJs.RadarController,
      chartJs.RadialLinearScale,
      chartJs.ScatterController,
      chartJs.Tooltip,
    );
    return chartJs.Chart;
  });
  return library;
}

const icon = (from: ChartSeriesConfig['icon']) => (typeof from === 'function' ? from() : from);

const srOnly = css`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/**
 * A Chart.js chart in the look of the page. It needs the `chart.js` package,
 * which is loaded when a chart has data.
 *
 * Set `data`, `options` and `config` as properties. `config` gives each series
 * its label, colour and icon. A colour in `data` may be a CSS variable, such as
 * `var(--color-desktop)`, which `config` defines for each of its keys.
 *
 * To a screen reader the chart is an image with a name and a description,
 * beside a table of its data. The arrow keys, Home and End read the values with
 * the tooltip, and Escape closes it. Name the chart with `aria-label` or
 * `aria-labelledby`.
 *
 * @element shadcn-chart
 *
 * @slot - `shadcn-chart-tooltip` and `shadcn-chart-legend`, which set how those are shown.
 *
 * @csspart container - The box that sets the chart's size.
 * @csspart canvas - The canvas Chart.js draws on.
 * @csspart legend - The legend.
 * @csspart legend-item - One entry of the legend.
 * @csspart tooltip - The tooltip.
 * @csspart tooltip-label - The tooltip's heading.
 * @csspart tooltip-item - One value in the tooltip.
 * @csspart indicator - The coloured mark beside a value.
 * @csspart table - The data table.
 *
 * @cssprop --chart-height - Height of the chart. Without it the ratio sets it.
 * @cssprop --chart-aspect-ratio - Width over height, 16 / 9, or 1 / 1 for round charts.
 * @cssprop --chart-1 - First series color.
 * @cssprop --chart-2 - Second series color.
 * @cssprop --chart-3 - Third series color.
 * @cssprop --chart-4 - Fourth series color.
 * @cssprop --chart-5 - Fifth series color.
 */
@customElement('shadcn-chart')
export class Chart extends LitElement {
  static override styles = [
    srOnly,
    probeStyles,
    css`
      :host {
        position: relative;
        display: block;
        width: 100%;
        font-family: var(--font-sans);
        font-size: var(--font-size-xs);
        line-height: 1rem;
        color: var(--foreground);
      }

      :host([hidden]) {
        display: none;
      }

      /* The container's height and ratio give it a least width, which stays in here. */
      .root {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }

      .container {
        --_ratio: 16 / 9;
        display: flex;
        flex-direction: column;
        width: 100%;
        height: var(--chart-height, auto);
        aspect-ratio: var(--chart-aspect-ratio, var(--_ratio));
      }

      .round {
        --_ratio: 1 / 1;
        max-height: var(--chart-height, 250px);
      }

      .plot {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        min-height: 0;
      }

      .surface {
        position: absolute;
        inset: 0;
      }

      canvas {
        display: block;
      }

      /* Takes the focus, and lets the pointer through to the canvas. */
      .points {
        position: absolute;
        inset: 0;
        pointer-events: none;
        border-radius: var(--radius-md);
        outline: none;
      }

      .points:focus-visible {
        /* Forced colours drop box shadows but paint this outline. */
        outline: 2px solid transparent;
        box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
      }

      .empty {
        display: grid;
        place-items: center;
        height: 100%;
        color: var(--muted-foreground);
        font-size: var(--font-size-sm);
        text-align: center;
      }

      .legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: var(--spacing-1) var(--spacing-4);
        padding-block-start: var(--spacing-3);
      }

      .legend.top {
        padding-block: 0 var(--spacing-3);
      }

      .legend-item {
        display: flex;
        align-items: center;
        gap: var(--spacing-1-5);
      }

      .legend-item svg {
        width: 0.75rem;
        height: 0.75rem;
        color: var(--muted-foreground);
      }

      .swatch {
        flex-shrink: 0;
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 2px;
        background: var(--_color);
        forced-color-adjust: none;
        /* A printer drops backgrounds. */
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .tooltip {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 1;
        box-sizing: border-box;
        display: grid;
        align-items: start;
        gap: var(--spacing-1-5);
        width: max-content;
        min-width: 8rem;
        max-width: 100%;
        padding: var(--spacing-1-5) var(--spacing-2-5);
        pointer-events: none;
        background: var(--background);
        border: 1px solid color-mix(in oklab, var(--border) 50%, transparent);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-xl);
      }

      .title {
        font-weight: var(--font-medium);
      }

      .items {
        display: grid;
        gap: var(--spacing-1-5);
      }

      .item {
        display: flex;
        flex-wrap: wrap;
        align-items: stretch;
        gap: var(--spacing-2);
      }

      .item.dot {
        align-items: center;
      }

      .item > svg {
        width: 0.625rem;
        height: 0.625rem;
        color: var(--muted-foreground);
      }

      .indicator {
        flex-shrink: 0;
        border-radius: 2px;
        background: var(--_color);
        forced-color-adjust: none;
      }

      .indicator.dot {
        width: 0.625rem;
        height: 0.625rem;
      }

      .indicator.line {
        width: 0.25rem;
      }

      .indicator.dashed {
        width: 0;
        background: transparent;
        border: 1.5px dashed var(--_color);
      }

      .nested .indicator.dashed {
        margin-block: var(--spacing-0-5);
      }

      .values {
        display: flex;
        flex: 1;
        justify-content: space-between;
        align-items: center;
        gap: var(--spacing-2);
        line-height: 1;
      }

      .nested .values {
        align-items: flex-end;
      }

      .name {
        display: grid;
        gap: var(--spacing-1-5);
        color: var(--muted-foreground);
      }

      .name .title {
        color: var(--foreground);
      }

      .value {
        font-family: var(--font-mono);
        font-weight: var(--font-medium);
        font-variant-numeric: tabular-nums;
      }

      .data:not(.sr-only) {
        overflow-x: auto;
        padding-block-start: var(--spacing-3);
      }

      table {
        width: 100%;
        border-collapse: collapse;
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      th,
      td {
        padding: var(--spacing-2);
        border-bottom: 1px solid var(--border);
        text-align: start;
        white-space: nowrap;
      }

      th {
        font-weight: var(--font-medium);
      }

      td,
      thead th:not(:first-child) {
        text-align: end;
        font-variant-numeric: tabular-nums;
      }
    `,
  ];

  /** The kind of chart. */
  @property({ type: String, reflect: true }) type: ChartKind = 'bar';

  /**
   * Chart.js data, or rows such as `{ month: 'May', desktop: 209 }`. `config` names the columns of
   * the rows to draw, and the first other column has the categories.
   */
  @property({ attribute: false }) data: ShadcnChartData | readonly object[] = { datasets: [] };

  /** Chart.js options, laid over the chart's own. */
  @property({ attribute: false }) options: ChartOptions = {};

  /** The label, colour and icon of each series. */
  @property({ attribute: false }) config: ChartConfig = {};

  /** The name of the chart. */
  @property({ type: String, attribute: 'aria-label' }) label = 'Chart';

  /** What the chart shows. Left out, it lists the series and the number of values. */
  @property({ type: String }) description?: string;

  /** The description when there is no other. `{series}` and `{count}` are filled in. */
  @property({ type: String, attribute: 'summary-label' }) summaryLabel = 'Series: {series}. Values: {count}.';

  /** The name of what the keyboard reads values from. `{name}` is filled in. */
  @property({ type: String, attribute: 'points-label' }) pointsLabel = '{name}: data points. Use the arrow keys.';

  /** The table's heading over the categories. */
  @property({ type: String, attribute: 'category-label' }) categoryLabel = 'Category';

  /** The table's heading over the series of a scatter or bubble chart. */
  @property({ type: String, attribute: 'series-label' }) seriesLabel = 'Series';

  /** Shown when there is no data. */
  @property({ type: String, attribute: 'empty-message' }) emptyMessage = 'No chart data available';

  /** Shows the data table under the chart. It is there for assistive technology either way. */
  @property({ type: Boolean, reflect: true, attribute: 'show-data' }) showData = false;

  /** The lines behind the values. */
  @property({ type: String }) grid: ChartGrid = 'solid';

  @state() private failed = false;
  @state() private tooltip: Tooltip | null = null;
  @state() private announcement = '';

  private plotted: ShadcnChartData = { datasets: [] };
  private instance?: ChartJS;
  private drawing?: Promise<void>;
  private stale = false;
  private palette?: ChartPalette;
  private theme = '';
  private colors: string[] = [];
  private stop?: number;
  private sizes?: ResizeObserver;
  private letters?: ResizeObserver;
  private drawnWidth = '';
  private shown = false;

  constructor() {
    super();
    const name = () => [this.renderRoot.querySelector('.label')];
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('canvas'),
      labelledBy: name,
      describedBy: () => [this.renderRoot.querySelector('.description')],
    });
    new NamingController(this, { target: () => this.renderRoot.querySelector('table'), labelledBy: name });
  }

  /** The Chart.js instance. It is there once `updateComplete` has resolved, when there is data. */
  get chart(): ChartJS | undefined {
    return this.instance;
  }

  /** @internal Its tooltip or legend element changed. */
  partChanged(): void {
    this.stale = true;
    this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.sizes = new ResizeObserver(([entry]) => {
      const shown = entry.contentRect.width > 0;
      // Nothing tells a hidden chart that the theme changed.
      if (shown && !this.shown) this.retheme();
      this.shown = shown;
    });
    this.sizes.observe(this);
    if (this.hasUpdated) this.partChanged();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.sizes?.disconnect();
    this.letters?.disconnect();
    this.destroy();
  }

  protected override async getUpdateComplete(): Promise<boolean> {
    const result = await super.getUpdateComplete();
    await this.drawing;
    return result;
  }

  private get hasData(): boolean {
    return this.plotted.datasets.length > 0;
  }

  private get legendElement(): ChartLegend | null {
    return this.querySelector<ChartLegend>(':scope > shadcn-chart-legend');
  }

  private get tooltipElement(): ChartTooltip | null {
    return this.querySelector<ChartTooltip>(':scope > shadcn-chart-tooltip');
  }

  private destroy(): void {
    this.instance?.destroy();
    this.instance = undefined;
    this.tooltip = null;
    this.stop = undefined;
  }

  /** The CSS colour of one value, for the parts drawn in HTML. */
  private colorOf(dataset: number, index: number): string {
    const source = this.plotted.datasets[dataset] as { backgroundColor?: unknown; borderColor?: unknown };
    const line = this.type === 'line' || this.type === 'area' || this.type === 'radar';
    const own = line ? (source.borderColor ?? source.backgroundColor) : (source.backgroundColor ?? source.borderColor);
    const color: unknown = Array.isArray(own) ? own[index % own.length] : own;
    if (typeof color === 'string') return color;
    const segmented = isSegmented(this.type);
    const entry = segmented ? segmentOf(this.plotted, this.config, index) : seriesOf(this.plotted, this.config, dataset);
    if (entry.config?.color || entry.config?.theme) return `var(${colorProperty(entry.key)})`;
    return `var(--chart-${((segmented ? index : dataset) % 5) + 1})`;
  }

  /** Defines `--color-<key>` for the config, and watches every variable in use. */
  private applyColors(): void {
    const container = this.renderRoot.querySelector<HTMLElement>('.root')!;
    this.colors.forEach((name) => container.style.removeProperty(name));
    this.colors = [];
    for (const [key, { color, theme }] of Object.entries(this.config)) {
      const value = theme ? `light-dark(${theme.light}, ${theme.dark})` : color;
      if (!value) continue;
      const name = colorProperty(key);
      container.style.setProperty(name, value);
      this.colors.push(name);
    }
    const own = this.plotted.datasets.flatMap((dataset) => {
      const { backgroundColor, borderColor } = dataset as { backgroundColor?: unknown; borderColor?: unknown };
      return [backgroundColor, borderColor].flat().filter((each): each is string => typeof each === 'string');
    });
    const used = own.flatMap((color) => [...color.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]));
    watch(this.renderRoot.querySelector('.probe')!, [...new Set([...this.colors, ...used])]);
  }

  private async load(): Promise<void> {
    let Chart: typeof ChartJS;
    try {
      Chart = await loadChartJs();
    } catch (error) {
      console.error(
        '<shadcn-chart> needs Chart.js. Install it with `npm install chart.js`, or add `chart.js` to your import map. The data is shown as a table.',
        error,
      );
      this.failed = true;
      return;
    }
    this.draw(Chart);
  }

  private draw(Chart: typeof ChartJS): void {
    const canvas = this.renderRoot.querySelector('canvas');
    if (!this.isConnected || !this.hasData || !canvas) return;
    this.applyColors();

    const probe = this.renderRoot.querySelector<HTMLElement>('.probe')!;
    const palette = readPalette(probe);
    const plan = planChart({
      type: this.type,
      data: this.plotted,
      config: this.config,
      options: this.options,
      palette,
      grid: this.grid,
      rtl: isRtl(this),
      motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      resolve: (color) => resolveColor(probe, color),
    });
    this.palette = palette;
    this.drawnWidth = lettersWidth(probe);
    (this.letters ??= new ResizeObserver(this.refont)).observe(probe);
    this.theme = JSON.stringify([palette, plan.colors]);
    this.addTooltip(plan.options);
    canvas.dir = isRtl(this) ? 'rtl' : 'ltr';

    if (this.instance && (this.instance.config as { type: string }).type !== plan.type) this.destroy();
    if (!this.instance) {
      this.instance = new Chart(canvas, {
        type: plan.type,
        data: plan.data,
        options: plan.options,
        plugins: [this.cursor],
      });
    } else {
      // Chart.js keeps the widths of its labels by the name of the font, which may have loaded since.
      for (const scale of Object.values(this.instance.scales) as { _longestTextCache?: object }[]) scale._longestTextCache = {};
      this.instance.data = plan.data;
      this.instance.options = plan.options;
      this.instance.update();
    }
  }

  /** A canvas keeps the letters it was drawn with, so another font, or one that arrives late, needs a new drawing. */
  private readonly refont = (): void => {
    const width = lettersWidth(this.renderRoot.querySelector('.probe')!);
    if (!this.instance || width === 'auto' || width === this.drawnWidth) return;
    void loadChartJs().then((Chart) => this.draw(Chart));
  };

  /** Puts the HTML tooltip in place of the canvas one, unless the options ask otherwise. */
  private addTooltip(options: ChartOptions): void {
    const own = this.options.plugins?.tooltip;
    const hidden = this.tooltipElement?.hidden;
    const plugins = (options.plugins ??= {});
    plugins.legend = { ...plugins.legend, display: false };
    if (own?.enabled === true && !hidden) return;
    plugins.tooltip = {
      ...plugins.tooltip,
      enabled: false,
      // It is HTML, so there is nothing for Chart.js to animate; it would only report late.
      animation: false,
      external:
        hidden || own?.enabled === false
          ? undefined
          : (own?.external ?? (({ tooltip }) => this.showTooltip(tooltip as TooltipModel<'bar'>))),
      // The tracks and the gaps of a radial chart have no values.
      ...(this.type === 'radial'
        ? {
            filter: (item: { datasetIndex: number; dataIndex: number }) =>
              item.datasetIndex % 2 === 0 && item.dataIndex === 0,
          }
        : {}),
    };
  }

  /** Redraws if the colours or the direction are no longer what was drawn. */
  private retheme = (): void => {
    const probe = this.renderRoot?.querySelector<HTMLElement>('.probe');
    if (!probe || !this.instance) return;
    const before = this.theme;
    const rtl = this.instance.canvas.dir === 'rtl';
    const palette = readPalette(probe);
    const colors = this.plotted.datasets.map((dataset, d) =>
      dataset.data.map((_, i) => resolveColor(probe, this.colorOf(d, i))),
    );
    const [was, drawn] = JSON.parse(before) as [ChartPalette, string[][]];
    if (rtl === isRtl(this) && JSON.stringify(was) === JSON.stringify(palette) && sameColors(drawn, colors)) return;
    void loadChartJs().then((Chart) => this.draw(Chart));
  };

  /** The shading or line that marks the category the tooltip is about. */
  private readonly cursor: Plugin = {
    id: 'shadcnCursor',
    beforeDatasetsDraw: (chart) => {
      const [active] = chart.tooltip?.getActiveElements() ?? [];
      const type = (chart.config as { type: string }).type;
      if (!active || !this.palette || (type !== 'bar' && type !== 'line')) return;
      const sideways = chart.options.indexAxis === 'y';
      const scale = chart.scales[sideways ? 'y' : 'x'];
      if (!scale) return;
      const at = scale.getPixelForValue(active.index);
      const { ctx, chartArea } = chart;
      ctx.save();
      if (type === 'bar') {
        const size = (sideways ? scale.height : scale.width) / Math.max(1, chart.data.labels?.length ?? 1);
        ctx.fillStyle = this.palette.track;
        if (sideways) ctx.fillRect(chartArea.left, at - size / 2, chartArea.width, size);
        else ctx.fillRect(at - size / 2, chartArea.top, size, chartArea.height);
      } else {
        ctx.strokeStyle = this.palette.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(at, chartArea.top);
        ctx.lineTo(at, chartArea.bottom);
        ctx.stroke();
      }
      ctx.restore();
    },
  };

  /** The data given, for a value Chart.js knows by its own numbering. */
  private source(datasetIndex: number, dataIndex: number): { dataset: number; index: number } {
    // Each ring of a radial chart is one value of the first dataset, and every other one a gap.
    return this.type === 'radial'
      ? { dataset: 0, index: datasetIndex / 2 }
      : { dataset: datasetIndex, index: dataIndex };
  }

  private itemOf(dataset: number, index: number): Tooltip['items'][number] {
    const series = seriesOf(this.plotted, this.config, dataset);
    const entry = isSegmented(this.type) ? segmentOf(this.plotted, this.config, index) : series;
    const named = this.tooltipElement?.nameKey;
    const value = this.plotted.datasets[dataset].data[index];
    return {
      key: entry.key,
      name: (named ? this.config[named]?.label : undefined) ?? entry.label,
      value,
      text: formatValue(value),
      color: this.colorOf(dataset, index),
      icon: entry.config?.icon,
    };
  }

  private showTooltip(model: TooltipModel<'bar'>): void {
    let next: Tooltip | null = null;
    if (model.opacity && model.dataPoints?.length) {
      const points = model.dataPoints.map((point) => this.source(point.datasetIndex, point.dataIndex));
      const items = points.map(({ dataset, index }) => this.itemOf(dataset, index));
      // The page's own tooltip callbacks say what a value reads as.
      const callbacks = this.options.plugins?.tooltip?.callbacks;
      if (callbacks?.label) items.forEach((item, i) => (item.text = model.body[i]?.lines.join(' ') ?? item.text));
      const [first] = points;
      const key = this.tooltipElement?.labelKey;
      const series = seriesOf(this.plotted, this.config, first.dataset).label;
      let title = isSegmented(this.type) ? series : categoryOf(this.plotted, first.index);
      if (key) title = this.config[key]?.label ?? title;
      if (callbacks?.title) title = model.title.join(' ');
      next = { title, items, x: model.caretX, y: model.caretY };
    }
    // Chart.js may call this while the element renders.
    queueMicrotask(() => {
      if (JSON.stringify(next) !== JSON.stringify(this.tooltip)) this.tooltip = next;
    });
  }

  private stops(): ChartStop[] {
    return stopsOf(this.type, this.plotted, (dataset) => this.instance?.isDatasetVisible(dataset) === false);
  }

  private read(position: number): void {
    const chart = this.instance;
    const stops = this.stops();
    if (!chart || !stops.length) return;
    this.stop = Math.max(0, Math.min(stops.length - 1, position));
    const { values } = stops[this.stop];

    const elements: ActiveElement[] = values.flatMap(({ dataset, index }) => {
      const at = this.type === 'radial' ? { datasetIndex: index * 2, index: 0 } : { datasetIndex: dataset, index };
      const element = chart.getDatasetMeta(at.datasetIndex)?.data[at.index];
      return element ? [{ ...at, element }] : [];
    });
    const points = elements.map(({ element }) => element.tooltipPosition(true));
    const middle = {
      x: points.reduce((sum, point) => sum + (point.x ?? 0), 0) / (points.length || 1),
      y: points.reduce((sum, point) => sum + (point.y ?? 0), 0) / (points.length || 1),
    };
    chart.setActiveElements(elements);
    chart.tooltip?.setActiveElements(elements, middle);
    chart.draw();

    const [first] = values;
    const category = isSegmented(this.type)
      ? segmentOf(this.plotted, this.config, first.index).label
      : stops[this.stop].category;
    const said = values
      .map(({ dataset, index }) => {
        const name = seriesOf(this.plotted, this.config, dataset).label;
        return `${name} ${formatValue(this.plotted.datasets[dataset].data[index])}`.trim();
      })
      .join(', ');
    this.announcement = category ? `${category}: ${said}` : said;
  }

  private dismiss(): boolean {
    const chart = this.instance;
    this.announcement = '';
    if (!chart?.tooltip?.getActiveElements().length) return false;
    chart.setActiveElements([]);
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    chart.draw();
    this.tooltip = null;
    return true;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      if (this.dismiss()) event.preventDefault();
      return;
    }
    const rtl = isRtl(this);
    const at = this.stop ?? 0;
    // Shown again where it was, after Escape.
    const open = Boolean(this.instance?.tooltip?.getActiveElements().length);
    const moves: Record<string, number> = {
      [rtl ? 'ArrowLeft' : 'ArrowRight']: at + 1,
      [rtl ? 'ArrowRight' : 'ArrowLeft']: open ? at - 1 : at,
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: Number.MAX_SAFE_INTEGER,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    this.read(moves[event.key]);
  }

  protected override willUpdate(): void {
    this.plotted = 'datasets' in this.data ? this.data : fromRows(this.data as Record<string, unknown>[], this.config);
  }

  protected override updated(changed: PropertyValues): void {
    const drawn = ['type', 'data', 'options', 'config', 'grid'];
    // A bare requestUpdate() is how a page says it changed the data in place.
    const redraw = this.stale || changed.size === 0 || drawn.some((name) => changed.has(name));
    this.stale = false;
    if (this.tooltip) this.placeTooltip();
    if (!redraw) return;
    if (!this.hasData) {
      if (this.instance) queueMicrotask(() => this.destroy());
      return;
    }
    if (this.failed) return;
    this.applyColors();
    this.drawing = this.load();
  }

  private placeTooltip(): void {
    const box = this.renderRoot.querySelector<HTMLElement>('.tooltip');
    const plot = this.renderRoot.querySelector<HTMLElement>('.plot');
    if (!box || !plot || !this.tooltip) return;
    const { x, y } = this.tooltip;
    const gap = 10;
    const { offsetWidth: width, offsetHeight: height } = box;
    const after = x + gap;
    const before = x - gap - width;
    let left = isRtl(this) ? before : after;
    if (left < 0) left = after;
    if (left + width > plot.clientWidth) left = before;
    left = Math.max(0, Math.min(left, plot.clientWidth - width));
    const top = Math.max(0, Math.min(y - height / 2, plot.clientHeight - height));
    box.style.translate = `${left}px ${top}px`;
  }

  private accessibleName(): string {
    const ids = this.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
    const root = this.getRootNode() as Document | ShadowRoot;
    const labelled = ids
      .map((id) => root.getElementById?.(id))
      .flatMap((element) => (element ? [textOf(element, this).trim()] : []))
      .join(' ');
    return labelled || this.getAttribute('aria-label') || this.label;
  }

  private summary(): string {
    const series = isSegmented(this.type)
      ? (this.plotted.labels ?? []).map((_, i) => segmentOf(this.plotted, this.config, i).label)
      : this.plotted.datasets.map((_, i) => seriesOf(this.plotted, this.config, i).label);
    const count = Math.max(0, ...this.plotted.datasets.map((dataset) => dataset.data.length));
    return this.summaryLabel
      .replace('{count}', String(count))
      .replace('{series}', () => series.filter(Boolean).join(', '));
  }

  private renderLegend(position: 'top' | 'bottom') {
    const element = this.legendElement;
    const legend = this.options.plugins?.legend as { display?: boolean; position?: string } | undefined;
    const wanted = element?.verticalAlign ?? (legend?.position === 'top' ? 'top' : 'bottom');
    if (element?.hidden || legend?.display === false || !this.hasData || wanted !== position) return nothing;

    const segmented = isSegmented(this.type);
    const entries = segmented
      ? (this.plotted.labels ?? []).map((_, i) => ({ ...segmentOf(this.plotted, this.config, i), color: this.colorOf(0, i) }))
      : this.plotted.datasets.map((_, d) => ({ ...seriesOf(this.plotted, this.config, d), color: this.colorOf(d, 0) }));
    const named = element?.nameKey;

    return html`<div part="legend" class="legend ${position}">
      ${entries.map((entry) => {
        const name = (named ? this.config[named]?.label : undefined) ?? entry.label;
        return name
          ? html`<div part="legend-item" class="legend-item">
              ${entry.config?.icon && !element?.hideIcon
                ? icon(entry.config.icon)
                : html`<span class="swatch" style=${inlineStyle({ '--_color': entry.color })}></span>`}${name}
            </div>`
          : nothing;
      })}
    </div>`;
  }

  private renderTooltip() {
    const tooltip = this.tooltip;
    if (!tooltip) return nothing;
    const options = this.tooltipElement;
    const indicator = options?.indicator ?? 'dot';
    const nested = tooltip.items.length === 1 && indicator !== 'dot';
    const label = options?.labelFormatter ? options.labelFormatter(tooltip.title, tooltip.items) : tooltip.title;
    const title = !options?.hideLabel && label ? html`<div part="tooltip-label" class="title">${label}</div>` : nothing;

    return html`<div part="tooltip" class="tooltip ${nested ? 'nested' : ''}">
      ${nested ? nothing : title}
      <div class="items">
        ${tooltip.items.map(
          (item) =>
            html`<div part="tooltip-item" class="item ${indicator}">
              ${options?.formatter
                ? options.formatter(item.value, item.name, item)
                : html`${item.icon
                      ? icon(item.icon)
                      : options?.hideIndicator
                        ? nothing
                        : html`<span part="indicator" class="indicator ${indicator}" style=${inlineStyle({ '--_color': item.color })}></span>`}
                    <span class="values">
                      <span class="name">${nested ? title : nothing}<span>${item.name}</span></span>
                      <span class="value">${item.text}</span>
                    </span>`}
            </div>`,
        )}
      </div>
    </div>`;
  }

  private renderTable() {
    if (!this.hasData) return nothing;
    const points = this.type === 'scatter' || this.type === 'bubble';
    const datasets = this.plotted.datasets;
    const name = (d: number) => seriesOf(this.plotted, this.config, d).label;
    let head: unknown[];
    let rows: unknown[][];
    if (points) {
      const bubble = this.type === 'bubble';
      head = [this.seriesLabel, 'X', 'Y', ...(bubble ? ['R'] : [])];
      rows = datasets.flatMap((dataset, d) =>
        dataset.data.map((value) => {
          const { x, y, r } = (value ?? {}) as { x?: unknown; y?: unknown; r?: unknown };
          return [name(d), formatValue(x), formatValue(y), ...(bubble ? [formatValue(r)] : [])];
        }),
      );
    } else {
      const segmented = isSegmented(this.type);
      const length = Math.max(this.plotted.labels?.length ?? 0, ...datasets.map((dataset) => dataset.data.length));
      head = [this.categoryLabel, ...datasets.map((_, d) => name(d))];
      rows = Array.from({ length }, (_, i) => [
        segmented ? segmentOf(this.plotted, this.config, i).label : categoryOf(this.plotted, i),
        ...datasets.map((dataset) => formatValue(dataset.data[i])),
      ]);
    }
    return html`<table part="table">
      <thead>
        <tr>
          ${head.map((each) => html`<th scope="col">${each}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${rows.map(
          ([first, ...rest]) =>
            html`<tr>
              <th scope="row">${first}</th>
              ${rest.map((each) => html`<td>${each}</td>`)}
            </tr>`,
        )}
      </tbody>
    </table>`;
  }

  override render() {
    const round = isSegmented(this.type) || this.type === 'radar';
    const table = this.showData || this.failed;
    return html`<div class="root">
      ${this.failed && this.hasData
        ? nothing
        : html`<div part="container" class="container ${round ? 'round' : ''}">
            ${this.renderLegend('top')}
            <div class="plot">
              ${this.hasData
                ? html`<div class="surface">
                      <canvas
                        part="canvas"
                        role="img"
                        aria-label=${this.label}
                        @pointerleave=${() => (this.tooltip = null)}
                      ></canvas>
                    </div>
                    <div
                      class="points"
                      role="application"
                      tabindex="0"
                      aria-label=${this.pointsLabel.replace('{name}', () => this.accessibleName())}
                      @focus=${() => this.read(this.stop ?? 0)}
                      @blur=${this.dismiss}
                      @keydown=${this.handleKeyDown}
                    ></div>
                    ${this.renderTooltip()}`
                : html`<div class="empty" role="status">${this.emptyMessage}</div>`}
            </div>
            ${this.renderLegend('bottom')}
          </div>`}
      <div class="data ${table ? '' : 'sr-only'}">${this.renderTable()}</div>
      <div class="sr-only" role="status">${this.announcement}</div>
      <span class="label" hidden>${this.label}</span>
      <span class="description" hidden>${this.description ?? (this.hasData ? this.summary() : '')}</span>
      <span class="probe" aria-hidden="true" @transitionrun=${this.retheme}></span>
    </div>`;
  }
}

const sameColors = (a: string[][], b: string[][]) => JSON.stringify(a) === JSON.stringify(b);

/** A part of a chart that only says how the chart should show something. */
abstract class ChartPart extends LitElement {
  static override styles = css`
    :host {
      display: none;
    }
  `;

  private chart?: Chart;

  override connectedCallback(): void {
    super.connectedCallback();
    this.chart = this.parentElement instanceof Chart ? this.parentElement : undefined;
    this.chart?.partChanged();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.chart?.partChanged();
  }

  protected override updated(): void {
    this.chart?.partChanged();
  }

  override render() {
    return nothing;
  }
}

/**
 * How the tooltip of the `shadcn-chart` around it is shown. A chart has a
 * tooltip without one. With `hidden` it has none.
 *
 * @element shadcn-chart-tooltip
 */
@customElement('shadcn-chart-tooltip')
export class ChartTooltip extends ChartPart {
  /** The mark beside each value. */
  @property({ type: String }) indicator: ChartIndicator = 'dot';

  /** Leaves out the heading. */
  @property({ type: Boolean, attribute: 'hide-label' }) hideLabel = false;

  /** Leaves out the marks. */
  @property({ type: Boolean, attribute: 'hide-indicator' }) hideIndicator = false;

  /** The config key whose label heads the tooltip. */
  @property({ type: String, attribute: 'label-key' }) labelKey?: string;

  /** The config key whose label names every value. */
  @property({ type: String, attribute: 'name-key' }) nameKey?: string;

  /** Returns what a row shows instead: text, a Lit template or a node. */
  @property({ attribute: false }) formatter?: ChartTooltipFormatter;

  /** Returns what the heading shows instead. */
  @property({ attribute: false }) labelFormatter?: ChartTooltipLabelFormatter;

  /** Turns the tooltip off. */
  @property({ type: Boolean, reflect: true }) override hidden = false;
}

/**
 * How the legend of the `shadcn-chart` around it is shown. A chart has a legend
 * without one. With `hidden` it has none.
 *
 * @element shadcn-chart-legend
 */
@customElement('shadcn-chart-legend')
export class ChartLegend extends ChartPart {
  /** Which side of the chart it is on. */
  @property({ type: String, attribute: 'vertical-align' }) verticalAlign?: 'top' | 'bottom';

  /** Shows colour squares even where the config has icons. */
  @property({ type: Boolean, attribute: 'hide-icon' }) hideIcon = false;

  /** The config key whose label names every entry. */
  @property({ type: String, attribute: 'name-key' }) nameKey?: string;

  /** Turns the legend off. */
  @property({ type: Boolean, reflect: true }) override hidden = false;
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-chart': Chart;
    'shadcn-chart-tooltip': ChartTooltip;
    'shadcn-chart-legend': ChartLegend;
  }
}
