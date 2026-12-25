import { expect, test } from 'vitest';
import { safeUrl } from './safe-url.js';

test.each([
  'https://example.com/a?b=c#d',
  'http://localhost:3000',
  '//example.com/a',
  '/docs/start',
  '../up',
  '#part',
  'mailto:a@example.com',
  'tel:+441234567890',
])('keeps %s', (url) => {
  expect(safeUrl(url)).toBe(url);
});

test.each([
  'javascript:alert(1)',
  ' javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  'java\nscript:alert(1)',
  '\u0001javascript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:msgbox(1)',
  'blob:https://example.com/1',
  'file:///etc/passwd',
  'https://',
  '',
  null,
  undefined,
])('refuses %j', (url) => {
  expect(safeUrl(url)).toBeUndefined();
});
