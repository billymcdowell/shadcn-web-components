/**
 * Colors: reading, writing and measuring them. Pure functions, no DOM.
 *
 * A color is a string: `#0057ff`, `#0057ff80`, `rgb()`, `hsl()` or
 * `oklch()`. Hex, rgb and hsl are kept as lower-case hex; oklch stays oklch.
 */

/** @typedef {string} Color */
/** @typedef {{ l: number, c: number, h: number, alpha: number }} Oklch */
/** @typedef {{ space: 'srgb', r: number, g: number, b: number, alpha: number } | ({ space: 'oklch' } & Oklch)} Parsed */

/** @param {number} n @param {number} low @param {number} high */
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const rad = Math.PI / 180;

/** @param {number} n @param {number} digits */
const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits + 0;

// Björn Ottosson's OKLab, between linear sRGB and polar form. The way back is
// the inverse of the way there, so a color of the screen returns to itself.
const rgbToCone = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const coneToLab = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];

/** @param {number[][]} m @returns {number[][]} */
function invert([[a, b, c], [d, e, f], [g, h, i]]) {
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
    [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
    [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det],
  ];
}
const labToCone = invert(coneToLab);
const coneToRgb = invert(rgbToCone);

/** @param {number[][]} m @param {number[]} v */
const multiply = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

/** @param {Oklch} color @returns {number[]} */
function oklchToLinear({ l, c, h }) {
  const cone = multiply(labToCone, [l, c * Math.cos(h * rad), c * Math.sin(h * rad)]);
  return multiply(coneToRgb, cone.map((v) => v ** 3));
}

/** @param {number[]} rgb linear @param {number} alpha @returns {Oklch} */
function linearToOklch(rgb, alpha) {
  const [l, a, b] = multiply(coneToLab, multiply(rgbToCone, rgb).map(Math.cbrt));
  const c = Math.hypot(a, b);
  const h = c < 1e-7 ? 0 : (Math.atan2(b, a) / rad + 360) % 360;
  return { l, c, h, alpha };
}

/** @param {number} v */
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** @param {number} v */
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** @param {number[]} rgb */
const inGamut = (rgb) => rgb.every((v) => v >= -1e-6 && v <= 1 + 1e-6);

/**
 * sRGB for an oklch color. One outside the gamut keeps its lightness and hue
 * and loses chroma until it fits.
 * @param {Oklch} color @returns {number[]} linear, 0 to 1
 */
function fitToSrgb(color) {
  if (color.l >= 1) return [1, 1, 1];
  if (color.l <= 0) return [0, 0, 0];
  let rgb = oklchToLinear(color);
  if (!inGamut(rgb)) {
    let low = 0;
    let high = color.c;
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2;
      if (inGamut(oklchToLinear({ ...color, c: mid }))) low = mid;
      else high = mid;
    }
    rgb = oklchToLinear({ ...color, c: low });
  }
  return rgb.map((v) => clamp(v, 0, 1));
}

/**
 * @param {string} token a number, a percentage or `none`
 * @param {number} full what 100% means
 * @returns {number | undefined}
 */
function readNumber(token, full) {
  if (token === 'none') return 0;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|rad|turn|grad)?$/i.exec(token);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return undefined;
  const unit = (match[2] ?? '').toLowerCase();
  if (unit === '%') return (value / 100) * full;
  if (unit === 'rad') return value / rad;
  if (unit === 'turn') return value * 360;
  if (unit === 'grad') return value * 0.9;
  return value;
}

/** @param {string | undefined} token @returns {number | undefined} */
function readAlpha(token) {
  if (token === undefined) return 1;
  const value = readNumber(token, 1);
  return value === undefined ? undefined : clamp(value, 0, 1);
}

/** @param {number} h degrees @param {number} s 0 to 1 @param {number} l 0 to 1 */
function hslToRgb(h, s, l) {
  const k = (/** @type {number} */ n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (/** @type {number} */ n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** @type {Record<string, string>} */
const named = { white: '#ffffff', black: '#000000', transparent: '#00000000' };

/**
 * @param {string} text
 * @returns {Parsed | null}
 */
function parse(text) {
  const source = String(text).trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(source);
  if (hex || source in named) {
    let digits = hex ? hex[1] : named[source].slice(1);
    if (digits.length <= 4) digits = [...digits].map((d) => d + d).join('');
    const byte = (/** @type {number} */ i) => parseInt(digits.slice(i, i + 2), 16);
    return { space: 'srgb', r: byte(0), g: byte(2), b: byte(4), alpha: digits.length === 8 ? byte(6) / 255 : 1 };
  }
  const fn = /^(rgba?|hsla?|oklch)\(\s*([^()]*?)\s*\)$/.exec(source);
  if (!fn) return null;
  const [main, slashAlpha] = fn[2].split('/').map((part) => part.trim());
  const parts = main.split(/[\s,]+/).filter(Boolean);
  const alphaToken = slashAlpha ?? (parts.length === 4 ? parts[3] : undefined);
  if (parts.length < 3 || parts.length > 4 || (parts.length === 4 && slashAlpha !== undefined)) return null;
  const alpha = readAlpha(alphaToken);
  if (alpha === undefined) return null;
  const [x, y, z] = parts;
  if (fn[1] === 'oklch') {
    const [l, c, h] = [readNumber(x, 1), readNumber(y, 0.4), readNumber(z, 360)];
    if (l === undefined || c === undefined || h === undefined) return null;
    return { space: 'oklch', l: clamp(l, 0, 1), c: Math.max(0, c), h: ((h % 360) + 360) % 360, alpha };
  }
  if (fn[1].startsWith('rgb')) {
    const [r, g, b] = [x, y, z].map((token) => readNumber(token, 255));
    if (r === undefined || g === undefined || b === undefined) return null;
    return { space: 'srgb', r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), alpha };
  }
  const [h, s, l] = [readNumber(x, 360), readNumber(y, 100), readNumber(z, 100)];
  if (h === undefined || s === undefined || l === undefined) return null;
  const [r, g, b] = hslToRgb(((h % 360) + 360) % 360, clamp(s, 0, 100) / 100, clamp(l, 0, 100) / 100);
  return { space: 'srgb', r, g, b, alpha };
}

/** @param {Parsed} parsed @returns {Oklch} */
function toPolar(parsed) {
  if (parsed.space === 'oklch') return parsed;
  const linear = [parsed.r, parsed.g, parsed.b].map((v) => toLinear(v / 255));
  return linearToOklch(linear, parsed.alpha);
}

/**
 * The color as 8-bit sRGB, which is what a screen shows.
 * @param {Parsed} parsed
 * @returns {{ r: number, g: number, b: number, alpha: number }}
 */
function toBytes(parsed) {
  if (parsed.space === 'srgb') {
    const { r, g, b, alpha } = parsed;
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), alpha };
  }
  const [r, g, b] = fitToSrgb(parsed).map((v) => Math.round(toGamma(v) * 255));
  return { r, g, b, alpha: parsed.alpha };
}

/** @param {number} n */
const trim = (n) => String(n);

/** @param {Oklch} color */
function formatOklch({ l, c, h, alpha }) {
  const chroma = round(clamp(c, 0, 0.5), 3);
  const hue = chroma === 0 ? 0 : round(h, 1) % 360;
  const percent = alpha < 1 ? ` / ${trim(round(alpha * 100, 1))}%` : '';
  return `oklch(${trim(round(clamp(l, 0, 1), 3))} ${trim(chroma)} ${trim(hue)}${percent})`;
}

/** @param {{ r: number, g: number, b: number, alpha: number }} bytes */
function formatHex({ r, g, b, alpha }) {
  const hex = (/** @type {number} */ n) => n.toString(16).padStart(2, '0');
  const a = Math.round(alpha * 255);
  return `#${hex(r)}${hex(g)}${hex(b)}${a === 255 ? '' : hex(a)}`;
}

/**
 * Reads any color the page accepts.
 * @param {string} text
 * @returns {Oklch | null}
 */
export function parseColor(text) {
  const parsed = parse(text);
  if (!parsed) return null;
  const { l, c, h, alpha } = toPolar(parsed);
  return { l, c, h, alpha };
}

/**
 * The form a design stores: hex, rgb and hsl as lower-case hex, oklch as
 * oklch with three decimals for lightness and chroma and one for hue.
 * @param {string} text
 * @returns {Color | null}
 */
export function normalizeColor(text) {
  const parsed = parse(text);
  if (!parsed) return null;
  return parsed.space === 'oklch' ? formatOklch(parsed) : formatHex(toBytes(parsed));
}

/** @param {Color} color @returns {string} `#rrggbb`, or `#rrggbbaa` when see-through */
export function toHex(color) {
  const parsed = parse(color);
  if (!parsed) throw new TypeError(`Not a color: ${color}`);
  return formatHex(toBytes(parsed));
}

/** @param {Color} color @returns {string} */
export function toOklch(color) {
  const parsed = parse(color);
  if (!parsed) throw new TypeError(`Not a color: ${color}`);
  return formatOklch(toPolar(parsed));
}

/** @param {Color} color @returns {string} `rgb(r g b)` or `rgb(r g b / a%)` */
export function toRgb(color) {
  const parsed = parse(color);
  if (!parsed) throw new TypeError(`Not a color: ${color}`);
  const { r, g, b, alpha } = toBytes(parsed);
  return `rgb(${r} ${g} ${b}${alpha < 1 ? ` / ${trim(round(alpha * 100, 1))}%` : ''})`;
}

/**
 * Builds an oklch color from its parts, in the stored form.
 * @param {number} l @param {number} c @param {number} h @param {number} [alpha]
 */
export function oklch(l, c, h, alpha = 1) {
  return formatOklch({ l, c, h, alpha });
}

/** @param {Color} color over `under` @param {Color} under */
function composite(color, under) {
  const top = toBytes(requireColor(color));
  const bottom = toBytes(requireColor(under));
  const mix = (/** @type {number} */ a, /** @type {number} */ b) => a * top.alpha + b * (1 - top.alpha);
  return [mix(top.r, bottom.r), mix(top.g, bottom.g), mix(top.b, bottom.b)];
}

/** @param {Color} color */
function requireColor(color) {
  const parsed = parse(color);
  if (!parsed) throw new TypeError(`Not a color: ${color}`);
  return parsed;
}

/** @param {number[]} rgb 0 to 255 */
const luminance = ([r, g, b]) => 0.2126 * toLinear(r / 255) + 0.7152 * toLinear(g / 255) + 0.0722 * toLinear(b / 255);

/**
 * WCAG 2 contrast ratio, 1 to 21. A see-through color is laid over `under`
 * (white unless given), and `a` is then laid over `b`.
 * @param {Color} a @param {Color} b @param {Color} [under]
 */
export function contrast(a, b, under = '#ffffff') {
  const back = composite(b, under);
  const front = composite(a, formatHex({ r: Math.round(back[0]), g: Math.round(back[1]), b: Math.round(back[2]), alpha: 1 }));
  const [x, y] = [luminance(front), luminance(back)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * A foreground with at least 4.5:1 on `color`: near white or near black, the
 * one with more contrast, pushed further if it needs to be.
 * @param {Color} color @param {Color} [under]
 */
export function readableOn(color, under) {
  const useLight = contrast('#ffffff', color, under) >= contrast('#000000', color, under);
  for (let l = useLight ? 0.985 : 0.205; l >= 0 && l <= 1; l += useLight ? 0.01 : -0.01) {
    const candidate = oklch(l, 0, 0);
    if (contrast(candidate, color, under) >= 4.5) return candidate;
  }
  return useLight ? 'oklch(1 0 0)' : 'oklch(0 0 0)';
}

/**
 * The same hue and chroma at another lightness.
 * @param {Color} color @param {number} l
 */
export function withLightness(color, l) {
  const { c, h, alpha } = /** @type {Oklch} */ (parseColor(color));
  return oklch(l, c, h, alpha);
}
