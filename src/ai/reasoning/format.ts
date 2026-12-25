/** Text the AI elements write: templates such as `Ran {command}`, and numbers and times through `Intl`. */
import { resolveLocale } from '../../components/calendar/locale.js';

export { resolveLocale };

/** `template` cut up, with each `{key}` of `values` replaced by its value, which may be a Lit template. */
export function fill(template: string, values: Record<string, unknown>): unknown[] {
  return template.split(/(\{\w+\})/).map((piece) => {
    const key = piece.slice(1, -1);
    return piece.startsWith('{') && Object.prototype.hasOwnProperty.call(values, key) ? values[key] : piece;
  });
}

/** The same, for a template whose values are all text. */
export const fillText = (template: string, values: Record<string, string | number>): string =>
  fill(template, values).join('');

export const formatNumber = (locale: string, value: number): string =>
  new Intl.NumberFormat(resolveLocale(locale)).format(value);

/** The template for one, or for any other number, with `{count}` filled in. */
export function countText(locale: string, count: number, one: string, other: string): string {
  const rule = new Intl.PluralRules(resolveLocale(locale)).select(count);
  return fillText(rule === 'one' ? one : other, { count: formatNumber(locale, count) });
}

/** A list such as "7 tests, 2 failed". */
export const formatList = (locale: string, items: string[]): string =>
  new Intl.ListFormat(resolveLocale(locale), { type: 'unit', style: 'short' }).format(items);

function unit(locale: string, value: number, name: string, digits = 0): string {
  return new Intl.NumberFormat(resolveLocale(locale), {
    style: 'unit',
    unit: name,
    unitDisplay: 'narrow',
    maximumFractionDigits: digits,
  }).format(value);
}

/** A time in seconds as "400ms", "1.2s", "48s", "3m 50s" or "1h 2m". */
export function formatDuration(locale: string, seconds: number): string {
  const total = Math.max(0, seconds);
  if (total > 0 && total < 0.9995) return unit(locale, Math.round(total * 1000), 'millisecond');
  if (total < 9.95) return unit(locale, total, 'second', 1);
  const whole = Math.round(total);
  if (whole < 60) return unit(locale, whole, 'second');
  const [large, small, size] = whole < 3600 ? ['minute', 'second', 60] : ['hour', 'minute', 3600];
  const first = Math.floor(whole / Number(size));
  const rest = Math.floor((whole % Number(size)) / (Number(size) / 60));
  const parts = [unit(locale, first, String(large))];
  if (rest) parts.push(unit(locale, rest, String(small)));
  return parts.join(' ');
}

/** A number that is a time, or `undefined`: data a model wrote may hold anything. */
export const seconds = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

/** Text for whatever a model put where text belongs. */
export const text = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';

/** The objects in what should be a list of them. */
export const objects = <T extends object>(value: unknown): T[] =>
  Array.isArray(value) ? value.filter((item): item is T => typeof item === 'object' && item !== null) : [];

/**
 * A key for each item, so that a list that grows or is sent again keeps its rows:
 * the `id`, else the name, numbered when it comes again.
 */
export function keyed<T>(items: T[], name: (item: T) => string): { item: T; key: string }[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = name(item);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return { item, key: count ? `${base}#${count}` : base };
  });
}
