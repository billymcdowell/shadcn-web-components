/**
 * Arithmetic on plain calendar dates, written `YYYY-MM-DD`, and months, written
 * `YYYY-MM`. Such a date is a square on a calendar and not a moment in time, so
 * days are counted as integers: no time zone and no daylight-saving change can
 * move one. Only `today()` and `toLocalDate()` touch the local clock.
 */

export interface DateParts {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

/** 0 is Sunday, 6 is Saturday. */
export type Weekday = number;

const pad = (value: number, length = 2): string => String(value).padStart(length, '0');

const isLeap = (year: number): boolean => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

export const daysInMonth = (year: number, month: number): number =>
  [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

export const formatParts = ({ year, month, day }: DateParts): string => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/** The numbers of a date that exists, else `null`. */
export function parseDate(value: string | null | undefined): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export const isDate = (value: string | null | undefined): boolean => parseDate(value) !== null;

export const isMonth = (value: string | null | undefined): boolean => isDate(`${value}-01`);

/** Howard Hinnant's `days_from_civil`: days since 1970-01-01 in the Gregorian calendar. */
function toDayNumber({ year, month, day }: DateParts): number {
  const shifted = month <= 2 ? year - 1 : year;
  const era = Math.floor(shifted / 400);
  const yearOfEra = shifted - era * 400;
  const dayOfYear = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function fromDayNumber(number: number): DateParts {
  const shifted = number + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const fromMarch = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * fromMarch + 2) / 5) + 1;
  const month = fromMarch < 10 ? fromMarch + 3 : fromMarch - 9;
  return { year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

const partsOf = (date: string): DateParts => parseDate(date) ?? { year: 1970, month: 1, day: 1 };

const first = toDayNumber({ year: 1, month: 1, day: 1 });
const last = toDayNumber({ year: 9999, month: 12, day: 31 });

/** `date` moved by `days`. It stops at the years four digits can write. */
export const addDays = (date: string, days: number): string =>
  formatParts(fromDayNumber(Math.min(last, Math.max(first, toDayNumber(partsOf(date)) + days))));

/** How many days `to` is after `from`. */
export const daysBetween = (from: string, to: string): number =>
  toDayNumber(partsOf(to)) - toDayNumber(partsOf(from));

/** `date` moved by `months`, on the same day or the last one the month has. */
export function addMonths(date: string, months: number): string {
  const { year, month, day } = partsOf(date);
  const index = year * 12 + (month - 1) + months;
  const [newYear, newMonth] = [Math.floor(index / 12), (((index % 12) + 12) % 12) + 1];
  if (newYear < 1 || newYear > 9999) return date;
  return formatParts({ year: newYear, month: newMonth, day: Math.min(day, daysInMonth(newYear, newMonth)) });
}

export const monthOf = (date: string): string => date.slice(0, 7);

export const addToMonth = (month: string, months: number): string => monthOf(addMonths(`${month}-01`, months));

// 1 January 1970 was a Thursday.
export const weekday = (date: string): Weekday => (((toDayNumber(partsOf(date)) + 4) % 7) + 7) % 7;

const intoWeek = (date: string, weekStartsOn: Weekday): number => (weekday(date) - weekStartsOn + 7) % 7;

export const startOfWeek = (date: string, weekStartsOn: Weekday): string =>
  addDays(date, -intoWeek(date, weekStartsOn));

export const endOfWeek = (date: string, weekStartsOn: Weekday): string =>
  addDays(date, 6 - intoWeek(date, weekStartsOn));

/**
 * The number of the week `date` is in. With weeks from Monday it follows ISO
 * 8601, where week 1 holds the year's first Thursday; otherwise week 1 holds
 * 1 January.
 */
export function weekNumber(date: string, weekStartsOn: Weekday): number {
  const anchor = weekStartsOn === 1 ? 4 : 1;
  const firstWeek = (year: number) => startOfWeek(formatParts({ year, month: 1, day: anchor }), weekStartsOn);
  const start = startOfWeek(date, weekStartsOn);
  let { year } = partsOf(date);
  if (start >= firstWeek(year + 1)) year += 1;
  else if (start < firstWeek(year)) year -= 1;
  return daysBetween(firstWeek(year), start) / 7 + 1;
}

/** A first and a last day. `to` is absent while only the first is chosen. */
export interface DateRange {
  from: string;
  to?: string;
}

/** Reads an ISO 8601 interval, `from/to`, or a single first day. */
export function parseRange(value: string | null | undefined): DateRange | null {
  const [from, to, ...rest] = (value ?? '').split('/');
  if (rest.length || !isDate(from) || (to && !isDate(to))) return null;
  return to ? { from, to } : { from };
}

export const formatRangeValue = (range: DateRange | null | undefined): string =>
  !range ? '' : range.to ? `${range.from}/${range.to}` : range.from;

/** The days that cannot be chosen, apart from those outside `min` and `max`. */
export interface Blocked {
  disabledDates: readonly string[];
  disabledWeekdays: readonly Weekday[];
  isDateDisabled?: (date: string) => boolean;
}

export const isBlocked = (date: string, { disabledDates, disabledWeekdays, isDateDisabled }: Blocked): boolean =>
  disabledDates.includes(date) || disabledWeekdays.includes(weekday(date)) || Boolean(isDateDisabled?.(date));

/** The dates in a list separated by spaces or commas, once each and in order. */
export const parseDates = (list: string | null | undefined): string[] =>
  [...new Set((list ?? '').split(/[\s,]+/).filter(isDate))].sort();

/** The date where the user is. */
export function today(): string {
  const now = new Date();
  return formatParts({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

/** Local midnight on `date`, for the events of earlier versions, which carried a `Date`. */
export function toLocalDate(date: string): Date {
  const { year, month, day } = partsOf(date);
  const local = new Date(2000, 0, 1);
  // The constructor reads years below 100 as 1900 and on.
  local.setFullYear(year, month - 1, day);
  return local;
}
