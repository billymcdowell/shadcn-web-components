/**
 * Reads a date as a person types it. It takes what the locale itself writes, in
 * any of its four lengths, `2026-06-21`, and numbers in the locale's order. It
 * refuses anything else rather than guess, so a date is never read wrong.
 */
import { formatParts, parseDate, today } from '../calendar/date.js';
import { dateParts, formatNumber } from '../calendar/locale.js';

interface Words {
  /** Month names, lower case. */
  months: Map<string, number>;
  /** Other words the locale writes in a date, such as "de" and weekday names. */
  fillers: Set<string>;
  /** Where the year comes among three numbers. */
  order: ('year' | 'month' | 'day')[];
}

const cache = new Map<string, Words>();

const wordPattern = /[\p{L}\p{M}]+/gu;

function wordsOf(locale: string): Words {
  const known = cache.get(locale);
  if (known) return known;

  const lower = (text: string) => text.normalize('NFKC').toLocaleLowerCase(locale);
  const months = new Map<string, number>();
  const fillers = new Set<string>(locale.startsWith('en') ? ['st', 'nd', 'rd', 'th'] : []);
  const addFillers = (text: string) => lower(text).match(wordPattern)?.forEach((word) => fillers.add(word));

  const long: Intl.DateTimeFormatOptions[] = [
    { month: 'long' },
    { day: 'numeric', month: 'long', year: 'numeric' },
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  ];
  const all = [
    ...long,
    ...long.map((options): Intl.DateTimeFormatOptions => ({ ...options, month: 'short' })),
    { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' } as const,
    { dateStyle: 'full' } as const,
    { dateStyle: 'long' } as const,
    { dateStyle: 'medium' } as const,
    { dateStyle: 'short' } as const,
  ];
  // The 14th to the 20th of June 2026 are one of each weekday.
  const dates = [
    ...Array.from({ length: 12 }, (_, month) => `2026-${String(month + 1).padStart(2, '0')}-15`),
    ...Array.from({ length: 7 }, (_, day) => `2026-06-${14 + day}`),
  ];
  for (const date of dates) {
    const month = Number(date.slice(5, 7));
    for (const options of all) {
      for (const part of dateParts(locale, date, options)) {
        // A month written with a number, as "6月", is read as that number.
        if (part.type === 'month' && !/\p{Nd}/u.test(part.value)) {
          const name = lower(part.value).replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '');
          if (name) months.set(name, month);
        } else addFillers(part.value);
      }
    }
  }

  const order = dateParts(locale, '2026-06-21', { year: 'numeric', month: 'numeric', day: 'numeric' })
    .map((part) => part.type)
    .filter((type): type is 'year' | 'month' | 'day' => type === 'year' || type === 'month' || type === 'day');

  const words = { months, fillers, order };
  cache.set(locale, words);
  return words;
}

/** Western digits for the locale's own, and for Arabic and Persian ones. */
function westernDigits(text: string, locale: string): string {
  const digits = new Map<string, string>();
  for (let digit = 0; digit < 10; digit += 1) {
    digits.set(formatNumber(locale, digit), String(digit));
    digits.set(String.fromCharCode(0x660 + digit), String(digit));
    digits.set(String.fromCharCode(0x6f0 + digit), String(digit));
  }
  return text.replace(/\p{Nd}/gu, (digit) => digits.get(digit) ?? digit);
}

/**
 * The months named by one run of letters, which may be several words run
 * together, as in Chinese, or a month with a particle before it, as in Hebrew.
 * `null` if any of it is not a word of a date.
 */
function read(word: string, { months, fillers }: Words): number[] | null {
  const whole = months.get(word);
  if (whole) return [whole];
  if (fillers.has(word)) return [];
  // The start of one month's name, as "sept".
  if (word.length >= 3) {
    const begun = new Set([...months].filter(([name]) => name.startsWith(word)).map(([, month]) => month));
    if (begun.size === 1) return [...begun];
  }
  for (let end = word.length - 1; end > 0; end -= 1) {
    const head = word.slice(0, end);
    const month = months.get(head);
    if (!month && !fillers.has(head)) continue;
    const rest = read(word.slice(end), { months, fillers, order: [] });
    if (rest) return month ? [month, ...rest] : rest;
  }
  return null;
}

/** A two-digit year is the one within eighty years back and twenty ahead. */
function century(year: number, now: number): number {
  const full = now - (now % 100) + year;
  if (full > now + 20) return full - 100;
  return full <= now - 80 ? full + 100 : full;
}

/** The date `text` says in `locale`, as `YYYY-MM-DD`, or `null`. `reference` is today. */
export function parseTypedDate(text: string, locale: string, reference = today()): string | null {
  // Formats for right-to-left languages put marks between the parts that nobody types.
  const clean = westernDigits(text.normalize('NFKC').replace(/[\u061c\u200b-\u200f\u2066-\u2069]/g, ''), locale)
    .toLocaleLowerCase(locale)
    .trim();
  const words = wordsOf(locale);

  // A name such as "ม.ค." is several runs of letters, so it is taken before the text is cut up.
  let rest = clean;
  const named: number[] = [];
  for (const [name, month] of words.months) {
    if (/^[\p{L}\p{M}]+$/u.test(name)) continue;
    const at = rest.indexOf(name);
    if (at < 0 || /[\p{L}\p{M}]/u.test(`${rest.charAt(at - 1)}${rest.charAt(at + name.length)}`)) continue;
    named.push(month);
    rest = `${rest.slice(0, at)} ${rest.slice(at + name.length)}`;
  }

  const numbers: string[] = [];
  for (const token of rest.match(/\p{Nd}+|[\p{L}\p{M}]+|[^\p{Nd}\p{L}\p{M}]+/gu) ?? []) {
    if (/^\d+$/.test(token)) numbers.push(token);
    else if (/^[\p{L}\p{M}]/u.test(token)) {
      const months = read(token, words);
      if (!months) return null;
      named.push(...months);
    } else if (!/^[\p{P}\p{Z}\s]+$/u.test(token)) return null;
  }
  if (named.length > 1) return null;

  let parts: { year: string; month: string; day: string };
  if (named.length) {
    if (numbers.length !== 2) return null;
    const four = numbers.findIndex((number) => number.length === 4);
    const at = four >= 0 ? four : words.order.indexOf('year') < words.order.indexOf('day') ? 0 : 1;
    parts = { year: numbers[at], month: String(named[0]), day: numbers[1 - at] };
  } else {
    if (numbers.length !== 3) return null;
    const order = numbers[0].length === 4 ? (['year', 'month', 'day'] as const) : words.order;
    parts = { year: '', month: '', day: '' };
    order.forEach((type, index) => (parts[type] = numbers[index]));
  }

  const { year, month, day } = parts;
  if ((year.length !== 2 && year.length !== 4) || month.length > 2 || day.length > 2) return null;
  const date = formatParts({
    year: year.length === 4 ? Number(year) : century(Number(year), parseDate(reference)!.year),
    month: Number(month),
    day: Number(day),
  });
  return parseDate(date) ? date : null;
}
