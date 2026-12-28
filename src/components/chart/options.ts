import type { ChartConfiguration, ChartDataset, ChartOptions, ChartType } from 'chart.js';
import {
  categoryOf,
  colorProperty,
  isSegmented,
  segmentOf,
  seriesOf,
  type ChartConfig,
  type ChartKind,
  type ShadcnChartData,
} from './config.js';
import type { ChartPalette } from './theme.js';

export type ChartGrid = 'solid' | 'dashed' | 'none';

export interface ChartInput {
  type: ChartKind;
  data: ShadcnChartData;
  config: ChartConfig;
  options: ChartOptions;
  palette: ChartPalette;
  grid: ChartGrid;
  rtl: boolean;
  motion: boolean;
  resolve: (color: string) => string;
}

export interface ChartPlan {
  type: ChartType;
  data: ChartConfiguration['data'];
  options: ChartOptions;
  /** The colour of each value: `colors[dataset][index]`, in the terms of the data given. */
  colors: string[][];
}

type Plain = Record<string, unknown>;

const isPlain = (value: unknown): value is Plain => Object.prototype.toString.call(value) === '[object Object]';

/** `over` on top of `base`, object by object. Anything else in `over` replaces. */
export function merge(base: Plain, over: Plain): Plain {
  const result: Plain = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const current = result[key];
    result[key] = isPlain(current) && isPlain(value) ? merge(current, value) : value;
  }
  return result;
}

const alpha = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`;

/** A dataset's own colour, the config's, or the next of the theme's. */
function colorsOf(input: ChartInput, property: 'backgroundColor' | 'borderColor'): string[][] {
  const { data, config, palette, resolve, type } = input;
  const segmented = isSegmented(type);
  return data.datasets.map((dataset, d) => {
    const source = dataset as unknown as Plain;
    const own = source[property] ?? source.backgroundColor ?? source.borderColor;
    return dataset.data.map((_, i) => {
      const color: unknown = Array.isArray(own) ? own[i % own.length] : own;
      if (typeof color === 'string') return resolve(color);
      const entry = segmented ? segmentOf(data, config, i) : seriesOf(data, config, d);
      if (entry.config?.color || entry.config?.theme) return resolve(`var(${colorProperty(entry.key)})`);
      return palette.series[(segmented ? i : d) % palette.series.length];
    });
  });
}

/** A colour as the page wrote it: one, a list, or a function left to Chart.js. */
function paint(input: ChartInput, own: unknown, fallback: unknown): unknown {
  if (typeof own === 'string') return input.resolve(own);
  if (Array.isArray(own)) return own.map((each) => (typeof each === 'string' ? input.resolve(each) : each));
  return own ?? fallback;
}

function datasetsOf(input: ChartInput, stacked: boolean): ChartDataset[] {
  const { data, type, palette, resolve } = input;
  const fills = colorsOf(input, 'backgroundColor');
  const lines = colorsOf(input, 'borderColor');
  const segmented = isSegmented(type);

  return data.datasets.map((dataset, d) => {
    const source = dataset as unknown as Plain;
    const kind = (source.type as ChartKind | undefined) ?? type;
    const one = (colors: string[][]) => colors[d][0] ?? palette.series[d % palette.series.length];
    let fill: unknown = segmented ? fills[d] : one(fills);
    let line: unknown = segmented ? lines[d] : one(lines);
    if (kind === 'area') fill = resolve(alpha(one(fills), 40));
    if (kind === 'radar') fill = resolve(alpha(one(fills), 60));
    if (kind === 'line') fill = one(fills);

    const backgroundColor = paint(input, source.backgroundColor, fill);
    // An area's own colour is its line; its fill is the same, seen through.
    const borderColor = paint(input, source.borderColor, line);
    const result: Plain = {
      ...source,
      backgroundColor: kind === 'area' && typeof source.backgroundColor === 'string' ? fill : backgroundColor,
      borderColor,
    };
    // Chart.js cannot work out a hover colour from every CSS colour, and upstream shows none.
    result.hoverBackgroundColor = source.hoverBackgroundColor ?? result.backgroundColor;
    result.hoverBorderColor = source.hoverBorderColor ?? borderColor;
    if (kind === 'area') {
      result.type = source.type && 'line';
      result.fill = source.fill ?? (stacked && d > 0 ? '-1' : 'origin');
    }
    if (kind === 'bar' && stacked) {
      // Only the ends of the stack are rounded, as upstream's stacked bars are.
      const first = d === 0 ? 4 : 0;
      const last = d === data.datasets.length - 1 ? 4 : 0;
      result.borderRadius =
        source.borderRadius ??
        (input.options.indexAxis === 'y'
          ? { topLeft: first, bottomLeft: first, topRight: last, bottomRight: last }
          : { bottomLeft: first, bottomRight: first, topLeft: last, topRight: last });
    }
    return result as unknown as ChartDataset;
  });
}

/**
 * One ring for each slice: the value, and the rest of the circle as its track.
 * A ring of nothing keeps each apart from the next.
 */
function radial(input: ChartInput, colors: string[][]): ChartConfiguration['data'] {
  const { data, config, palette } = input;
  const [first] = data.datasets;
  const values = (first?.data ?? []).map((value) => Math.max(0, Number(value) || 0));
  const max = Math.max(...values, 0);
  return {
    labels: ['', ''],
    datasets: values.flatMap((value, i) => [
      {
        label: segmentOf(data, config, i).label,
        data: [value, max - value],
        backgroundColor: [colors[0][i], palette.track],
        hoverBackgroundColor: [colors[0][i], palette.track],
      },
      { data: [1], weight: 0.2, backgroundColor: ['transparent'], hoverBackgroundColor: ['transparent'] },
    ]),
  };
}

function scalesOf(input: ChartInput, stacked: boolean): Plain {
  const { type, palette, grid, rtl, options } = input;
  const font = { family: palette.font, size: 12 };
  const ticks = { color: palette.muted, font, padding: 8 };
  const lines = {
    border: { display: false, dash: grid === 'dashed' ? [4, 4] : [] },
    grid: { display: grid !== 'none', color: palette.grid, drawTicks: false },
  };

  if (type === 'radar' || type === 'polarArea') {
    return {
      r: {
        beginAtZero: true,
        angleLines: { color: palette.border },
        grid: { display: grid !== 'none', color: palette.border },
        ticks: { display: false, maxTicksLimit: 5 },
        pointLabels: { color: palette.muted, font },
      },
    };
  }
  if (isSegmented(type)) return {};

  const points = type === 'scatter' || type === 'bubble';
  const sideways = options.indexAxis === 'y';
  const category = {
    stacked,
    border: { display: false },
    grid: { display: false },
    ticks: { ...ticks, maxRotation: 0 },
  };
  const value = { stacked, beginAtZero: !points, ...lines, ticks: { ...ticks, maxTicksLimit: 6 } };
  // Chart.js leaves no room for the outer labels of a reversed axis, so they turn
  // inwards, and labels are skipped sooner, or an outer one would touch the next.
  if (rtl && (type === 'line' || type === 'area')) Object.assign(category.ticks, { align: 'inner', autoSkipPadding: 8 });
  const x = points ? { ...value } : sideways ? value : category;
  const y = points ? value : sideways ? category : value;
  return {
    x: { ...x, reverse: rtl },
    y: { ...y, position: rtl ? 'right' : 'left' },
  };
}

export function planChart(input: ChartInput): ChartPlan {
  const { type, data, options, palette, motion } = input;
  const scales = options.scales as Record<string, { stacked?: unknown } | undefined> | undefined;
  const stacked = Boolean(scales?.y?.stacked || scales?.x?.stacked);
  const colors = colorsOf(input, type === 'line' || type === 'area' ? 'borderColor' : 'backgroundColor');
  const round = isSegmented(type) || type === 'radar';

  const defaults: Plain = {
    responsive: true,
    maintainAspectRatio: false,
    color: palette.muted,
    borderColor: palette.grid,
    font: { family: palette.font, size: 12 },
    animation: motion ? {} : false,
    // A mark that eases in and out can be left behind when the arrow keys outrun it.
    transitions: { active: { animation: { duration: 0 } } },
    interaction: round && type !== 'radar' ? { mode: 'nearest', intersect: true } : { mode: 'index', intersect: false },
    layout: { padding: 4 },
    elements: {
      bar: { borderRadius: 4, borderSkipped: false, borderWidth: 0 },
      line: { borderWidth: type === 'radar' ? 1 : 2, fill: type === 'radar' },
      point: { radius: type === 'scatter' || type === 'bubble' ? 3 : 0, hoverRadius: 4, hitRadius: 8 },
      arc: { borderWidth: 0 },
    },
    datasets: {
      bar: { categoryPercentage: 0.8, barPercentage: 0.9 },
      line: { cubicInterpolationMode: 'monotone' },
      doughnut: { cutout: type === 'radial' ? '30%' : '60%' },
    },
    plugins: { filler: { propagate: true } },
    scales: scalesOf(input, stacked),
  };

  const chartType: ChartType = type === 'area' ? 'line' : type === 'radial' ? 'doughnut' : type;
  return {
    type: chartType,
    data:
      type === 'radial'
        ? radial(input, colors)
        : { ...data, labels: data.labels && [...data.labels], datasets: datasetsOf(input, stacked) },
    options: merge(defaults, options as Plain) as ChartOptions,
    colors,
  };
}

/** A group of values that are read together: one category, or one point. */
export interface ChartStop {
  category: string;
  /** Where each value is in the data given. */
  values: { dataset: number; index: number }[];
}

/** The groups the arrow keys step through. */
export function stopsOf(type: ChartKind, data: ShadcnChartData, hidden: (dataset: number) => boolean): ChartStop[] {
  if (type === 'scatter' || type === 'bubble') {
    return data.datasets.flatMap((dataset, d) =>
      hidden(d) ? [] : dataset.data.map((_, index) => ({ category: '', values: [{ dataset: d, index }] })),
    );
  }
  const length = Math.max(data.labels?.length ?? 0, ...data.datasets.map((dataset) => dataset.data.length));
  return Array.from({ length }, (_, index) => ({
    category: categoryOf(data, index),
    values: data.datasets.flatMap((dataset, d) =>
      // A radial chart shows its first dataset alone.
      hidden(d) || (type === 'radial' && d > 0) || dataset.data[index] === null || dataset.data[index] === undefined
        ? []
        : [{ dataset: d, index }],
    ),
  })).filter((stop) => stop.values.length);
}
