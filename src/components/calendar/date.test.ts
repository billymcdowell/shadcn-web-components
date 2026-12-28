import { describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import '../../../test/helpers.js';
import {
  addDays,
  addMonths,
  daysBetween,
  endOfWeek,
  isDate,
  monthOf,
  parseDates,
  startOfWeek,
  today,
  toLocalDate,
  weekday,
  weekNumber,
} from './date.js';

/** Runs exports of a module in a page whose clock is set to `timeZone`. */
const inZone = (timeZone: string, module: string, calls: [string, ...unknown[]][]) =>
  commands.callInTimeZone(timeZone, new URL(module, import.meta.url).href, calls);

describe('plain dates', () => {
  test('are only dates that exist, written YYYY-MM-DD', () => {
    expect(['2026-06-21', '2024-02-29', '0001-01-01', '9999-12-31'].filter(isDate)).toHaveLength(4);
    for (const text of ['', '2026-6-21', '2026-02-29', '2026-13-01', '2026-00-10', '2026-06-31', 'today', '20260621']) {
      expect(isDate(text), text).toBe(false);
    }
  });

  test('count days across months, leap years and centuries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('1900-02-28', 1)).toBe('1900-03-01');
    expect(addDays('2000-03-01', -1)).toBe('2000-02-29');
    expect(addDays('2026-06-21', 365)).toBe('2027-06-21');
    expect(daysBetween('2026-06-01', '2026-06-07')).toBe(6);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
  });

  test('agree with a count of every day for four hundred years', () => {
    const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let day = '1800-01-01';
    let weekdayOfDay = 3;
    for (let year = 1800; year <= 2200; year += 1) {
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      for (let month = 1; month <= 12; month += 1) {
        const length = month === 2 && leap ? 29 : lengths[month - 1];
        for (let date = 1; date <= length; date += 1) {
          const expected = `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
          if (day !== expected || weekday(day) !== weekdayOfDay) throw new Error(`${day} is not ${expected}`);
          day = addDays(day, 1);
          weekdayOfDay = (weekdayOfDay + 1) % 7;
        }
      }
    }
    expect(day).toBe('2201-01-01');
  });

  test('keep the day of the month across months, or take the last one', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2026-01-15', -13)).toBe('2024-12-15');
    expect(monthOf('2026-06-21')).toBe('2026-06');
  });

  test('stop at the first and last year they can be written in', () => {
    expect(addDays('9999-12-31', 1)).toBe('9999-12-31');
    expect(addMonths('0001-01-05', -1)).toBe('0001-01-05');
  });

  test('find a week for any first day', () => {
    // 21 June 2026 is a Sunday.
    expect(weekday('2026-06-21')).toBe(0);
    expect(startOfWeek('2026-06-21', 0)).toBe('2026-06-21');
    expect(startOfWeek('2026-06-21', 1)).toBe('2026-06-15');
    expect(endOfWeek('2026-06-21', 1)).toBe('2026-06-21');
    expect(endOfWeek('2026-06-21', 6)).toBe('2026-06-26');
  });

  test('number weeks by ISO 8601 from Monday, else from the week of 1 January', () => {
    expect(weekNumber('2021-01-01', 1)).toBe(53);
    expect(weekNumber('2026-01-01', 1)).toBe(1);
    expect(weekNumber('2024-12-30', 1)).toBe(1);
    expect(weekNumber('2026-12-31', 1)).toBe(53);
    expect(weekNumber('2026-01-03', 0)).toBe(1);
    expect(weekNumber('2026-01-04', 0)).toBe(2);
    expect(weekNumber('2026-12-27', 0)).toBe(1);
  });

  test('read a list as dates, leaving out what is not one', () => {
    expect(parseDates('2026-06-03, 2026-06-01  nonsense 2026-06-03')).toEqual(['2026-06-01', '2026-06-03']);
  });

  test('take today and the old event dates from the local calendar', () => {
    const now = new Date();
    const local = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
    expect(today().split('-').map(Number)).toEqual(local);
    const date = toLocalDate('0050-03-07');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([50, 2, 7]);
  });
});

describe('plain dates where the clocks skip midnight', () => {
  // Cuba and Chile move their clocks forward at midnight, so these days start at 01:00.
  test.each([
    ['America/Havana', '2026-03-08', [2026, 2, 8]],
    ['America/Santiago', '2026-09-06', [2026, 8, 6]],
  ] as const)('%s: no day slips', async (zone, changeover, [year, month, day]) => {
    const [midnight] = await commands.midnightsInTimeZone(zone, [[year, month, day]]);
    expect(midnight, 'midnight does not exist there on this day').toEqual([day, 1]);

    const results = await inZone(zone, './date.ts', [
      ['addDays', addDays(changeover, -1), 1],
      ['addDays', changeover, 1],
      ['addDays', changeover, -1],
      ['weekday', changeover],
      ['isDate', changeover],
      ['daysBetween', addDays(changeover, -1), addDays(changeover, 1)],
    ]);
    expect(results).toEqual([changeover, addDays(changeover, 1), addDays(changeover, -1), 0, true, 2]);

    const [name, number] = await inZone(zone, './locale.ts', [
      ['formatDate', 'en-US', changeover, { dateStyle: 'full' }],
      ['formatDate', 'en-US', changeover, { day: 'numeric' }],
    ]);
    expect(name).toContain(` ${day}, ${year}`);
    expect(number).toBe(String(day));
  });

  test('Samoa: the day the island skipped is still a date', async () => {
    // The browser turns 30 December 2011 into the 31st there.
    const [midnight] = await commands.midnightsInTimeZone('Pacific/Apia', [[2011, 11, 30]]);
    expect(midnight).toEqual([31, 0]);

    const results = await inZone('Pacific/Apia', './date.ts', [
      ['addDays', '2011-12-29', 1],
      ['addDays', '2011-12-30', 1],
      ['weekday', '2011-12-30'],
    ]);
    expect(results).toEqual(['2011-12-30', '2011-12-31', 5]);

    const [name] = await inZone('Pacific/Apia', './locale.ts', [
      ['formatDate', 'en-US', '2011-12-30', { dateStyle: 'long' }],
    ]);
    expect(name).toBe('December 30, 2011');
  });
});
