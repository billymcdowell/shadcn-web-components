import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, normalizeColor, parseColor, readableOn, toHex, toOklch } from '../../cli/lib/theme/index.mjs';
import { random } from './theme-random.mjs';

test('known conversions (CSS Color 4 and the web)', () => {
  assert.equal(toHex('oklch(0.62796 0.25768 29.23)'), '#ff0000');
  assert.equal(toHex('oklch(1 0 0)'), '#ffffff');
  assert.equal(toHex('oklch(0 0 0)'), '#000000');
  assert.equal(toOklch('#ffffff'), 'oklch(1 0 0)');
  assert.equal(toOklch('#ff0000'), 'oklch(0.628 0.258 29.2)');
  assert.equal(toOklch('#0057ff'), 'oklch(0.537 0.257 262.5)');
  assert.equal(toHex('hsl(220 100% 50%)'), '#0055ff');
  assert.equal(toHex('rgb(0 87 255 / 50%)'), '#0057ff80');
  assert.equal(toHex('rgb(0%, 100%, 0%)'), '#00ff00');
  assert.equal(toHex('hsl(0.5turn 100% 50%)'), '#00ffff');
});

test('a color outside the screen loses chroma and keeps its lightness and hue', () => {
  const hex = toHex('oklch(0.8 0.4 150)');
  const back = parseColor(hex);
  assert.ok(Math.abs(back.l - 0.8) < 0.02, String(back.l));
  assert.ok(Math.abs(back.h - 150) < 6, String(back.h));
  assert.ok(back.c < 0.4);
  assert.equal(toHex('oklch(1.2 0.3 20)'), '#ffffff');
});

test('hex, rgb and hsl come out as lower-case hex, oklch stays oklch', () => {
  assert.equal(normalizeColor('#0057FF'), '#0057ff');
  assert.equal(normalizeColor('#05f'), '#0055ff');
  assert.equal(normalizeColor('#05f8'), '#0055ff88');
  assert.equal(normalizeColor('#0057ffff'), '#0057ff');
  assert.equal(normalizeColor('rgb(0 87 255)'), '#0057ff');
  assert.equal(normalizeColor('rgba(0, 87, 255, 0.5)'), '#0057ff80');
  assert.equal(normalizeColor('oklch(62% 0.19 255deg)'), 'oklch(0.62 0.19 255)');
  assert.equal(normalizeColor('oklch(0.5004 0.1996 255.04 / 0.1)'), 'oklch(0.5 0.2 255 / 10%)');
  assert.equal(normalizeColor('oklch(1 0 0 / 10%)'), 'oklch(1 0 0 / 10%)');
  assert.equal(normalizeColor('oklch(0.577 0.245 27.325)'), 'oklch(0.577 0.245 27.3)');
  for (const bad of ['', 'red-ish', '#12', '#12345', 'rgb(1 2)', 'oklch(a b c)', 'hsl(1 2 3 4 5)', 'var(--x)']) assert.equal(normalizeColor(bad), null, bad);
});

test('every kind of hex round trips through oklch exactly', () => {
  const r = random(7);
  for (let i = 0; i < 5000; i++) {
    const hex = `#${r.int(0x1000000).toString(16).padStart(6, '0')}`;
    const { l, c, h } = parseColor(hex);
    assert.equal(toHex(`oklch(${l} ${c} ${h})`), hex);
  }
});

test('contrast follows WCAG 2', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.ok(Math.abs(contrast('#777777', '#ffffff') - 4.48) < 0.01);
  assert.equal(contrast('#ffffff', '#ffffff'), 1);
  // See-through white on a dark page is a gray text.
  assert.ok(contrast('oklch(1 0 0 / 50%)', '#000000', '#000000') < 21);
  assert.ok(Math.abs(contrast('#808080', '#000000') - contrast('#000000', '#808080')) < 1e-9);
});

test('readableOn gives 4.5:1 on any color, including the hard ones', () => {
  const r = random(11);
  const colors = ['#ffeb3b', '#0a0a0a', '#ffffff', '#000000', '#0057ff', '#ff5a5f', '#767676', '#777777', '#808080', '#949494'];
  for (let i = 0; i < 3000; i++) colors.push(`#${r.int(0x1000000).toString(16).padStart(6, '0')}`);
  for (const color of colors) assert.ok(contrast(readableOn(color), color) >= 4.5, color);
});
