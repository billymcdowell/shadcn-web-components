/**
 * The code of a design: `w1`, then base62 of one integer.
 *
 * Bits from the lowest: a mask of the fields that are not the default, those
 * fields, a 16-bit checksum, and a single 1 on top, which marks where the code
 * ends. A default design is five characters after `w1`.
 */
import { oklch } from './color.mjs';
import { normalizeDesign } from './design.mjs';
import { fonts } from './fonts.mjs';
import { radiusStep, shadows, spacings } from './options.mjs';
import { baseColors, brandColors } from './palettes.mjs';
import { tokenNames } from './tokens.mjs';
import { designFromPreset, extrasOf, looksLikeShadcnCode } from './shadcn.mjs';

export class ThemeCodeError extends Error {
  name = 'ThemeCodeError';
}

const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const version = '1';
const checksumBits = 16;

const baseIds = baseColors.map((base) => base.id);
const brandIds = ['base', ...brandColors.map((brand) => brand.id)];
const chartIds = ['default', 'brand', 'base', ...brandColors.map((brand) => brand.id)];
const fontIds = fonts.map((font) => font.id);
const sources = ['fontsource-variable', 'fontsource', 'own'];

class Writer {
  value = 0n;
  length = 0;
  /** @param {number} n @param {number} bits */
  put(n, bits) {
    this.value |= BigInt(n) << BigInt(this.length);
    this.length += bits;
  }
}

class Reader {
  /** @param {bigint} value @param {number} length */
  constructor(value, length) {
    this.value = value;
    this.length = length;
    this.position = 0;
  }

  /** @param {number} bits */
  take(bits) {
    if (this.position + bits > this.length) throw broken();
    const n = Number((this.value >> BigInt(this.position)) & ((1n << BigInt(bits)) - 1n));
    this.position += bits;
    return n;
  }

  /** @param {readonly string[]} list @param {number} bits */
  pick(list, bits) {
    const index = this.take(bits);
    if (index >= list.length) throw broken();
    return list[index];
  }
}

const broken = () =>
  new ThemeCodeError('This code is cut short or has a typo. Copy it again from the designer, or ask for a new one.');

/** CRC-16 of the bits and how many there are, so a missing character shows too. */
function checksum(/** @type {bigint} */ value, /** @type {number} */ length) {
  let crc = 0xffff;
  const feed = (/** @type {number} */ byte) => {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  };
  feed(length & 255);
  feed(length >> 8);
  for (let i = 0; i < length; i += 8) feed(Number((value >> BigInt(i)) & 0xffn));
  return crc;
}

/** @param {Writer} w @param {string} color a stored color */
function putColor(w, color) {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(color);
  if (hex) {
    w.put(hex[2] ? 1 : 0, 2);
    w.put(parseInt(hex[1], 16), 24);
    if (hex[2]) w.put(parseInt(hex[2], 16), 8);
    return;
  }
  const [, l, c, h, alpha] = /** @type {RegExpExecArray} */ (/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)$/.exec(color));
  w.put(alpha === undefined ? 2 : 3, 2);
  w.put(Math.round(Number(l) * 1000), 10);
  w.put(Math.round(Number(c) * 1000), 9);
  w.put(Math.round(Number(h) * 10), 12);
  if (alpha !== undefined) w.put(Math.round(Number(alpha) * 10), 10);
}

/** @param {Reader} r */
function takeColor(r) {
  const kind = r.take(2);
  if (kind < 2) {
    const rgb = r.take(24).toString(16).padStart(6, '0');
    return `#${rgb}${kind ? r.take(8).toString(16).padStart(2, '0') : ''}`;
  }
  const [l, c, h] = [r.take(10), r.take(9), r.take(12)];
  return oklch(l / 1000, c / 1000, h / 10, kind === 3 ? r.take(10) / 1000 : 1);
}

/** @param {Writer} w @param {import('./design.mjs').ThemeDesign['font']} font */
function putFont(w, font) {
  if (typeof font === 'string') {
    w.put(0, 1);
    w.put(fontIds.indexOf(font), 6);
    return;
  }
  const bytes = new TextEncoder().encode(font.name);
  w.put(1, 1);
  w.put(sources.indexOf(font.source), 2);
  w.put(bytes.length, 8);
  for (const byte of bytes) w.put(byte, 8);
}

/** @param {Reader} r @returns {import('./design.mjs').ThemeDesign['font']} */
function takeFont(r) {
  if (!r.take(1)) return /** @type {import('./design.mjs').ThemeDesign['font']} */ (r.pick(fontIds, 6));
  const source = /** @type {'fontsource-variable' | 'fontsource' | 'own'} */ (r.pick(sources, 2));
  const bytes = Uint8Array.from({ length: r.take(8) }, () => r.take(8));
  return { name: new TextDecoder().decode(bytes), source };
}

/** @param {Writer} w @param {Record<string, string | undefined>} colors */
function putColors(w, colors) {
  const set = tokenNames.filter((name) => colors[name]);
  w.put(tokenNames.length, 6);
  tokenNames.forEach((name) => w.put(colors[name] ? 1 : 0, 1));
  for (const name of set) putColor(w, /** @type {string} */ (colors[name]));
}

/** @param {Reader} r */
function takeColors(r) {
  const count = r.take(6);
  const names = tokenNames.filter((_, index) => index < count).filter(() => r.take(1));
  return Object.fromEntries(names.map((name) => [name, takeColor(r)]));
}

/**
 * A code for a design. Anything unusual in the design is tidied first.
 * @param {import('./design.mjs').ThemeDesign} design
 * @returns {string}
 */
export function encodeDesign(design) {
  const d = normalizeDesign(design);
  const w = new Writer();
  const mask = [
    d.base !== 'neutral',
    d.brand !== 'base',
    d.chart !== 'default',
    d.font !== 'default',
    d.heading !== 'body',
    d.mono !== 'default-mono',
    d.radius !== 0.625,
    d.shadow !== 'default' || d.spacing !== 'default' || d.highlight !== 'subtle',
    Object.keys(d.colors.light).length > 0,
    Object.keys(d.colors.dark).length > 0,
  ];
  mask.forEach((on) => w.put(on ? 1 : 0, 1));

  if (mask[0]) {
    if (typeof d.base === 'object') (w.put(1, 1), putColor(w, d.base.tint));
    else (w.put(0, 1), w.put(baseIds.indexOf(d.base), 3));
  }
  if (mask[1]) {
    if (typeof d.brand === 'string') (w.put(0, 2), w.put(brandIds.indexOf(d.brand), 5));
    else {
      w.put(d.brand.dark ? 2 : 1, 2);
      putColor(w, d.brand.light);
      if (d.brand.dark) putColor(w, d.brand.dark);
    }
  }
  if (mask[2]) {
    if (typeof d.chart === 'string') (w.put(0, 1), w.put(chartIds.indexOf(d.chart), 5));
    else (w.put(1, 1), putColor(w, d.chart.color));
  }
  if (mask[3]) putFont(w, d.font);
  if (mask[4]) {
    if (d.heading === 'body') w.put(1, 1);
    else (w.put(0, 1), putFont(w, d.heading));
  }
  if (mask[5]) putFont(w, d.mono);
  if (mask[6]) w.put(Math.round(d.radius / radiusStep), 6);
  if (mask[7]) {
    w.put(shadows.findIndex((s) => s.id === d.shadow), 2);
    w.put(spacings.findIndex((s) => s.id === d.spacing), 2);
    w.put(d.highlight === 'bold' ? 1 : 0, 1);
  }
  if (mask[8]) putColors(w, d.colors.light);
  if (mask[9]) putColors(w, d.colors.dark);

  const total = w.value | (BigInt(checksum(w.value, w.length)) << BigInt(w.length)) | (1n << BigInt(w.length + checksumBits));
  let text = '';
  for (let n = total; n > 0n; n /= 62n) text = alphabet[Number(n % 62n)] + text;
  return `w${version}${text}`;
}

/**
 * @param {string} code a code of ours, `w1…`
 * @returns {import('./design.mjs').ThemeDesign}
 */
function decodeOwn(code) {
  const digit = code[1];
  if (!/^\d$/.test(digit ?? '')) throw broken();
  if (digit !== version) throw new ThemeCodeError('This code was made by a newer version. Run it with @latest.');
  let total = 0n;
  for (const char of code.slice(2)) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw broken();
    total = total * 62n + BigInt(index);
  }
  const length = total.toString(2).length - 1 - checksumBits;
  if (length < 10) throw broken();
  const payload = total & ((1n << BigInt(length)) - 1n);
  if (Number((total >> BigInt(length)) & 0xffffn) !== checksum(payload, length)) throw broken();

  const r = new Reader(payload, length);
  const mask = Array.from({ length: 10 }, () => r.take(1) === 1);
  /** @type {Record<string, any>} */
  const d = {};
  if (mask[0]) d.base = r.take(1) ? { tint: takeColor(r) } : r.pick(baseIds, 3);
  if (mask[1]) {
    const kind = r.take(2);
    if (kind === 0) d.brand = r.pick(brandIds, 5);
    else if (kind > 2) throw broken();
    else d.brand = { light: takeColor(r), ...(kind === 2 && { dark: takeColor(r) }) };
  }
  if (mask[2]) d.chart = r.take(1) ? { color: takeColor(r) } : r.pick(chartIds, 5);
  if (mask[3]) d.font = takeFont(r);
  if (mask[4]) d.heading = r.take(1) ? 'body' : takeFont(r);
  if (mask[5]) d.mono = takeFont(r);
  if (mask[6]) d.radius = r.take(6) * radiusStep;
  if (mask[7]) {
    d.shadow = r.pick(shadows.map((s) => s.id), 2);
    d.spacing = r.pick(spacings.map((s) => s.id), 2);
    d.highlight = r.take(1) ? 'bold' : 'subtle';
  }
  d.colors = { light: mask[8] ? takeColors(r) : {}, dark: mask[9] ? takeColors(r) : {} };
  if (r.position !== length) throw broken();
  return normalizeDesign(d);
}

const notACode = () =>
  new ThemeCodeError('This is not a theme code. Codes from the designer start with w1, and codes from ui.shadcn.com with a or b.');

/**
 * The code inside text: the code alone, a link to the designer, `--preset b27GcrRo`
 * or a whole command that has one.
 * @param {string} text
 * @returns {string}
 */
export function findCode(text) {
  const trimmed = String(text).trim();
  const own = /(?<![0-9A-Za-z])w\d[0-9A-Za-z]*/.exec(trimmed);
  if (own) return own[0];
  if (looksLikeShadcnCode(trimmed)) return trimmed;
  const preset = /(?:--preset[=\s]+|[?&](?:preset|code)=)([ab][0-9A-Za-z]{1,9})(?![0-9A-Za-z])/.exec(trimmed);
  if (preset) return preset[1];
  throw notACode();
}

/**
 * The design a code stands for. Takes our codes and shadcn/ui's, alone or
 * inside a link or a command.
 * @param {string} code
 * @returns {import('./design.mjs').ThemeDesign}
 */
export function decodeDesign(code) {
  const found = findCode(code);
  if (found.startsWith('w')) return decodeOwn(found);
  return normalizeDesign(designFromPreset(found));
}

/**
 * What a shadcn/ui code sets that a theme here cannot carry: style, icon
 * library and menu color. Empty for one of our codes.
 * @param {string} code
 * @returns {string[]}
 */
export function shadcnExtras(code) {
  try {
    const found = findCode(code);
    return found.startsWith('w') ? [] : extrasOf(found);
  } catch {
    return [];
  }
}
