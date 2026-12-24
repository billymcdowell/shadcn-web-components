import { describe, expect, test } from 'vitest';
import '../../../test/helpers.js';
import { formatDate } from '../calendar/locale.js';
import { parseTypedDate } from './parse.js';

const parse = (text: string, locale: string) => parseTypedDate(text, locale, '2026-06-10');

const locales = [
  'en-US',
  'en-GB',
  'fr-FR',
  'de-DE',
  'es-ES',
  'it-IT',
  'pt-BR',
  'nl-NL',
  'pl-PL',
  'ru-RU',
  'tr-TR',
  'vi-VN',
  'el-GR',
  'ja-JP',
  'zh-CN',
  'ko-KR',
  'hi-IN',
  'bn-BD',
  'th-TH',
  'ar-EG',
  'ar-SA',
  'he-IL',
  'fa-IR',
];

describe('typed dates', () => {
  test.each(locales)('%s: reads back everything it writes', (locale) => {
    const wrong: string[] = [];
    for (const dateStyle of ['full', 'long', 'medium', 'short'] as const) {
      for (let month = 1; month <= 12; month += 1) {
        const date = `2026-${String(month).padStart(2, '0')}-03`;
        const written = formatDate(locale, date, { dateStyle });
        if (parse(written, locale) !== date) wrong.push(`${dateStyle} ${date}: ${written}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test('takes numbers in the order the locale writes them', () => {
    expect(parse('6/7/2026', 'en-US')).toBe('2026-06-07');
    expect(parse('6/7/2026', 'en-GB')).toBe('2026-07-06');
    expect(parse('06.07.2026', 'de-DE')).toBe('2026-07-06');
    expect(parse('6 7 2026', 'en-US')).toBe('2026-06-07');
  });

  test('takes year-month-day in any locale', () => {
    for (const locale of ['en-US', 'en-GB', 'ja-JP']) {
      expect(parse('2026-06-07', locale)).toBe('2026-06-07');
      expect(parse('2026/6/7', locale)).toBe('2026-06-07');
    }
  });

  test('takes month names, whole, short or begun', () => {
    for (const text of ['June 21, 2026', 'jun 21 2026', '21 June 2026', 'Sunday, June 21st, 2026', 'JUNE 21 26']) {
      expect(parse(text, 'en-US'), text).toBe('2026-06-21');
    }
    expect(parse('21 Sept 2026', 'en-US')).toBe('2026-09-21');
    expect(parse('21 de junio de 2026', 'es-ES')).toBe('2026-06-21');
  });

  test('puts a two-digit year in the nearest century', () => {
    expect(parse('1/2/45', 'en-US')).toBe('2045-01-02');
    expect(parse('1/2/85', 'en-US')).toBe('1985-01-02');
  });

  test('takes the locale’s own numerals and western ones', () => {
    expect(parse('٢١/٦/٢٠٢٦', 'ar-EG')).toBe('2026-06-21');
    expect(parse('21/6/2026', 'ar-EG')).toBe('2026-06-21');
    expect(parse('２０２６年６月２１日', 'ja-JP')).toBe('2026-06-21');
  });

  test.each([
    '',
    '   ',
    'tomorrow',
    'June',
    'June 21',
    '6/21',
    '6/31/2026',
    '2/29/2026',
    '13/1/2026',
    '6/21/026',
    '6/21/202',
    '6/21/2026/4',
    '6/21/2026 noon',
    'June July 2026',
    '21 Ju 2026',
    '6$21$2026',
    '-6/21/2026x',
  ])('refuses %j', (text) => {
    expect(parse(text, 'en-US')).toBeNull();
  });
});
