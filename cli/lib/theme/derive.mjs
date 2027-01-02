/**
 * Colors worked out from a color of your own: a tinted gray, a brand color's
 * dark twin, and a ramp for the charts.
 */
import { contrast, normalizeColor, oklch, parseColor, readableOn, withLightness } from './color.mjs';
import { baseColors } from './palettes.mjs';
import { textPairs } from './tokens.mjs';

/** @typedef {Record<string, string>} Tokens */

/**
 * How much of the tint each neutral token takes, as a share of the tint's
 * strength. Read off shadcn's own tinted grays (mauve, mist, taupe, olive).
 * @type {Record<'light' | 'dark', [number, string][]>}
 */
const tintShare = {
  light: [
    [0.2, 'foreground card-foreground popover-foreground sidebar-foreground'],
    [0.45, 'primary secondary-foreground accent-foreground sidebar-primary sidebar-accent-foreground'],
    [0.1, 'primary-foreground sidebar sidebar-primary-foreground secondary muted accent sidebar-accent'],
    [1, 'muted-foreground chart-2'],
    [0.22, 'border input sidebar-border'],
    [0.65, 'ring sidebar-ring'],
    [0.35, 'chart-1'],
    [0.85, 'chart-3'],
    [0.75, 'chart-4'],
    [0.55, 'chart-5'],
  ],
  dark: [
    [0.33, 'background'],
    [0.12, 'foreground card-foreground popover-foreground secondary-foreground accent-foreground sidebar-foreground sidebar-primary-foreground sidebar-accent-foreground'],
    [0.6, 'card popover sidebar primary-foreground'],
    [0.3, 'primary'],
    [0.75, 'secondary muted accent sidebar-accent chart-5'],
    [1, 'muted-foreground'],
    [1.4, 'ring sidebar-ring chart-2'],
    [0.5, 'chart-1'],
    [1.2, 'chart-3'],
    [1.1, 'chart-4'],
  ],
};

/** The strongest chroma a tinted gray takes: shadcn's mauve, the most colorful, has 0.034. */
const strongestTint = 0.034;

/** @type {Map<string, Record<'light' | 'dark', Tokens>>} */
const tinted = new Map();

/**
 * A gray family of your own: the neutral one's lightness with the tint's hue
 * and a little of its chroma. Text on it keeps 4.5:1.
 * @param {string} tint
 * @returns {Record<'light' | 'dark', Tokens>}
 */
export function tintedBase(tint) {
  const cached = tinted.get(tint);
  if (cached) return cached;
  const { c, h } = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(tint));
  const strength = Math.min(strongestTint, c * 0.3);
  const neutral = /** @type {Record<'light' | 'dark', Tokens>} */ (baseColors[0]);
  /** @type {Record<'light' | 'dark', Record<string, string>>} */
  const result = { light: { ...neutral.light }, dark: { ...neutral.dark } };
  for (const mode of /** @type {const} */ (['light', 'dark'])) {
    for (const [share, names] of tintShare[mode]) {
      for (const name of names.split(' ')) {
        const { l } = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(neutral[mode][name]));
        result[mode][name] = oklch(l, share * strength, h);
      }
    }
    fixText(result[mode], result[mode].background);
  }
  tinted.set(tint, result);
  return result;
}

/**
 * The text color moved away from its surface, in small steps of lightness,
 * until it reads. A gray text that is a hair too faint stays a gray text.
 * @param {string} text @param {string} surface @param {string} under
 */
function nudge(text, surface, under) {
  const { l } = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(text));
  const direction = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(surface)).l > l ? -1 : 1;
  for (let step = 1; step <= 40; step++) {
    const candidate = withLightness(text, Math.min(1, Math.max(0, l + (direction * step) / 200)));
    if (contrast(candidate, surface, under) >= 4.5) return candidate;
  }
  return readableOn(surface, under);
}

/**
 * Gives every text color that falls under 4.5:1 on its surface one that does not.
 * @param {Tokens} tokens changed in place
 * @param {string} under what a see-through surface lies on
 * @param {Iterable<string>} [except] text tokens to leave alone
 * @param {Iterable<string>} [surfaces] check only the text on these; all when omitted
 */
export function fixText(tokens, under, except = [], surfaces = undefined) {
  const left = new Set(except);
  const only = surfaces && new Set(surfaces);
  for (const [surface, text] of textPairs) {
    if (text === 'destructive-foreground' || left.has(text) || (only && !only.has(surface))) continue;
    if (contrast(tokens[text], tokens[surface], under) < 4.5) tokens[text] = nudge(tokens[text], tokens[surface], under);
  }
}

/**
 * The dark mode twin of a brand color: itself when it has 3:1 on the dark
 * background, otherwise the nearest lighter step that has.
 * @param {string} color @param {string} background
 */
export function darkBrand(color, background) {
  if (contrast(color, background) >= 3) return color;
  const { l } = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(color));
  for (let step = Math.ceil(l * 100) + 1; step <= 100; step++) {
    const candidate = withLightness(color, step / 100);
    if (contrast(candidate, background) >= 3) return candidate;
  }
  return withLightness(color, 1);
}

/** The lightness, in thousandths, that chart colors worked out here take: a deep tone to a pale tint. */
const chartRange = { from: 420, to: 840 };

/** How far in lightness, in thousandths, each chart color is at least from the one before it. */
const neighborGap = 105;

/**
 * Five chart colors for a color of your own: the first is the color itself, so
 * a chart of one series shows it, and the others are in its hue. Each next one
 * has the lightness farthest from all before it, so the first two or three,
 * which most charts use, differ most. Listed colors keep shadcn's ramps instead.
 * @param {string} color
 * @returns {string[]}
 */
export function chartRamp(color) {
  const { l, c, h } = /** @type {NonNullable<ReturnType<typeof parseColor>>} */ (parseColor(color));
  const steps = [Math.round(l * 1000)];
  while (steps.length < 5) {
    const previous = steps[steps.length - 1];
    let best = { step: 0, gap: -1, fromPrevious: 0 };
    for (let step = chartRange.from; step <= chartRange.to; step++) {
      const gap = Math.min(...steps.map((used) => Math.abs(used - step)));
      const fromPrevious = Math.abs(previous - step);
      if (fromPrevious < neighborGap) continue;
      if (gap > best.gap || (gap === best.gap && fromPrevious > best.fromPrevious)) best = { step, gap, fromPrevious };
    }
    steps.push(best.step);
  }
  const rest = steps.slice(1).map((step) => oklch(step / 1000, Math.min(c, 0.25) * (step > 750 ? 0.75 : 1), h));
  return [/** @type {string} */ (normalizeColor(color)), ...rest];
}

/**
 * What a brand color of your own sets in one mode.
 * @param {string} primary @param {string} background
 * @returns {Tokens}
 */
export function brandTokens(primary, background) {
  const color = /** @type {string} */ (normalizeColor(primary));
  const text = readableOn(color, background);
  return {
    primary: color,
    'primary-foreground': text,
    'sidebar-primary': color,
    'sidebar-primary-foreground': text,
  };
}
