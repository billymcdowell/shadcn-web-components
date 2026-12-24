/**
 * What a locale says about dates: names, numerals and the first day of the week,
 * all from `Intl`. The calendar is always the Gregorian one, whatever the locale
 * would otherwise count in, because the grid is.
 */
import { parseDate, type Weekday } from './date.js';

/** `locale` if the browser can read it, else its own. */
export function resolveLocale(locale: string | undefined): string {
  try {
    const [known] = Intl.getCanonicalLocales(locale || []);
    if (known) return known;
  } catch {
    // A tag such as `en_US` is not one. The browser's own locale is used instead.
  }
  return new Intl.DateTimeFormat().resolvedOptions().locale;
}

const formats = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (!format) {
    // UTC on both sides, here and in `instant`: a plain date has no time zone to read.
    format = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    formats.set(key, format);
  }
  return format;
}

/** The instant `formatter` reads back as `date`. */
function instant(date: string): Date {
  const { year, month, day } = parseDate(date) ?? { year: 1970, month: 1, day: 1 };
  const utc = new Date(Date.UTC(2000, 0, 1, 12));
  // `Date.UTC` reads years below 100 as 1900 and on.
  utc.setUTCFullYear(year, month - 1, day);
  return utc;
}

export const formatDate = (locale: string, date: string, options: Intl.DateTimeFormatOptions): string =>
  formatter(locale, options).format(instant(date));

export const dateParts = (
  locale: string,
  date: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatPart[] => formatter(locale, options).formatToParts(instant(date));

export function formatRange(locale: string, from: string, to: string, options: Intl.DateTimeFormatOptions): string {
  return formatter(locale, options).formatRange(instant(from), instant(to));
}

/** A whole number in the locale's numerals. */
export const formatNumber = (locale: string, value: number): string =>
  new Intl.NumberFormat(locale, { useGrouping: false }).format(value);

/**
 * Regions whose week does not start on Monday, from CLDR 48. Only for Firefox,
 * which does not report it.
 */
const firstDays: [Weekday, string][] = [
  [5, 'MV'],
  [6, 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'],
  [
    0,
    'AG AS BD BR BS BT BU BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP ' +
      'PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW',
  ],
];

interface LocaleWeek {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
}

export function firstDayFromTable(locale: string): Weekday {
  const tag = new Intl.Locale(locale);
  const asked = /-fw-(sun|mon|tue|wed|thu|fri|sat)/.exec(tag.toString())?.[1];
  if (asked) return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(asked);
  const region = tag.region ?? tag.maximize().region ?? '';
  return firstDays.find(([, regions]) => regions.split(' ').includes(region))?.[0] ?? 1;
}

export function firstDayOfWeek(locale: string): Weekday {
  const tag = new Intl.Locale(locale) as Intl.Locale & LocaleWeek;
  const week = tag.getWeekInfo?.() ?? tag.weekInfo;
  return week ? week.firstDay % 7 : firstDayFromTable(locale);
}

/** The month and year of a heading. */
export const monthName = (locale: string, month: string): string =>
  formatDate(locale, `${month}-01`, { month: 'long', year: 'numeric' });

/** A weekday short enough to head a column: "Su", "So", "日". */
export function weekdayName(locale: string, date: string): string {
  const short = formatDate(locale, date, { weekday: 'short' }).replace(/\./g, '');
  if (locale.startsWith('en')) return short.slice(0, 2);
  return [...short].length > 3 ? formatDate(locale, date, { weekday: 'narrow' }) : short;
}

/** "Today" in the locale's own word. */
export function todayName(locale: string): string {
  const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'day');
  return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
}

/** Whether the locale writes the year before the month, as Japanese does. */
export const yearComesFirst = (locale: string): boolean =>
  dateParts(locale, '2026-06-21', { month: 'long', year: 'numeric' }).find(
    (part) => part.type === 'year' || part.type === 'month',
  )?.type === 'year';
