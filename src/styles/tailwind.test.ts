import { expect, test } from 'vitest';
import tailwind from './tailwind.css?raw';
import tokens from './tokens.css?raw';

test('Tailwind has a class for every color token', () => {
  const colors = [...new Set([...tokens.matchAll(/--([\w-]+): oklch\(/g)].map(([, name]) => name))].sort();
  const classes = [...tailwind.matchAll(/--color-([\w-]+): var\(--\1\);/g)].map(([, name]) => name).sort();

  expect(colors.length).toBeGreaterThan(20);
  expect(classes).toEqual(colors);
});
