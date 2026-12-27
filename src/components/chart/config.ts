import type { ChartData, ChartDataset, ChartType } from 'chart.js';
import type { TemplateResult } from 'lit';

/** A Chart.js chart type, or `area` or `radial`. */
export type ChartKind = ChartType | 'area' | 'radial';

/** How one series, or one slice, is named and coloured. */
export interface ChartSeriesConfig {
  /** Its name in the tooltip, the legend and the table. */
  label?: string;
  /** Any CSS colour, such as `var(--chart-2)`. */
  color?: string;
  /** A colour for each theme, instead of `color`. */
  theme?: { light: string; dark: string };
  /** Shown in the tooltip and the legend in place of the colour square. */
  icon?: TemplateResult | (() => unknown);
}

/**
 * Keys are a dataset's `key`, or else its `label`. In a pie, doughnut, radial or
 * polar area chart they are the labels of the slices.
 */
export type ChartConfig = Record<string, ChartSeriesConfig>;

/** Chart.js data. A dataset may give a `key` to find it in the config by. */
export interface ShadcnChartData extends Omit<ChartData, 'datasets'> {
  datasets: (ChartDataset & { key?: string })[];
}

/** Chart.js data from rows, the shape that the charts of shadcn/ui take. */
export function fromRows(rows: readonly Record<string, unknown>[], config: ChartConfig): ShadcnChartData {
  const columns = Object.keys(rows[0] ?? {});
  const named = columns.filter((column) => column in config);
  const category = columns.find((column) => !named.includes(column)) ?? '';
  const series = named.length ? named : columns.filter((column) => column !== category);
  return {
    labels: rows.map((row) => row[category]),
    datasets: series.map((key) => ({ key, data: rows.map((row) => row[key] as number) })),
  };
}

/** Whether each slice, not each dataset, has its own colour and name. */
export const isSegmented = (type: ChartKind): boolean =>
  type === 'pie' || type === 'doughnut' || type === 'polarArea' || type === 'radial';

/** The name a config colour goes by, so a dataset can use `var(--color-<key>)`. */
export const colorProperty = (key: string): string => `--color-${key.trim().replace(/[^\w-]+/g, '-')}`;

const text = (value: unknown): string => (Array.isArray(value) ? value.join(' ') : String(value ?? ''));

export const categoryOf = (data: ShadcnChartData, index: number): string => text(data.labels?.[index]);

/** The config key and the name of a dataset. */
export function seriesOf(data: ShadcnChartData, config: ChartConfig, index: number) {
  const dataset = data.datasets[index];
  const key = dataset.key ?? dataset.label ?? '';
  return { key, config: config[key], label: config[key]?.label ?? dataset.label ?? key };
}

/** The config and the name of a slice. */
export function segmentOf(data: ShadcnChartData, config: ChartConfig, index: number) {
  const key = categoryOf(data, index);
  return { key, config: config[key], label: config[key]?.label ?? key };
}

/** A value as people read it. */
export function formatValue(value: unknown): string {
  if (typeof value === 'number') return Number.isFinite(value) ? value.toLocaleString() : '–';
  if (value === null || value === undefined) return '–';
  if (Array.isArray(value)) return value.map(formatValue).join(' – ');
  if (typeof value === 'object') {
    const { x, y, r } = value as { x?: unknown; y?: unknown; r?: unknown };
    return [x, y, r]
      .filter((each) => each !== undefined)
      .map(formatValue)
      .join(', ');
  }
  return String(value);
}
