/**
 * The design object: its defaults, how to tidy one, and the theme it gives.
 */
import { normalizeColor } from './color.mjs';
import { brandTokens, chartRamp, darkBrand, fixText, tintedBase } from './derive.mjs';
import { fontStack, fonts } from './fonts.mjs';
import { radiusMax, radiusStep, scaleSpacing, shadows, spacingScale, spacings } from './options.mjs';
import { baseColors, brandColors, destructiveForeground, libraryCharts } from './palettes.mjs';
import { tokenNames } from './tokens.mjs';

/** @typedef {(typeof baseColors)[number]['id']} BaseId */
/** @typedef {(typeof brandColors)[number]['id']} BrandId */
/** @typedef {(typeof fonts)[number]['id']} FontId */
/**
 * @typedef {{
 *   base: BaseId | { tint: import('./color.mjs').Color },
 *   brand: 'base' | BrandId | { light: import('./color.mjs').Color, dark?: import('./color.mjs').Color },
 *   chart: 'default' | 'brand' | 'base' | BrandId | { color: import('./color.mjs').Color },
 *   font: FontId | import('./fonts.mjs').CustomFont,
 *   heading: 'body' | FontId | import('./fonts.mjs').CustomFont,
 *   mono: FontId | import('./fonts.mjs').CustomFont,
 *   radius: number,
 *   shadow: (typeof shadows)[number]['id'],
 *   spacing: (typeof spacings)[number]['id'],
 *   highlight: 'subtle' | 'bold',
 *   colors: { light: Partial<Record<import('./tokens.mjs').TokenName, import('./color.mjs').Color>>, dark: Partial<Record<import('./tokens.mjs').TokenName, import('./color.mjs').Color>> },
 * }} ThemeDesign
 */
/**
 * @typedef {{
 *   light: Record<string, import('./color.mjs').Color>,
 *   dark: Record<string, import('./color.mjs').Color>,
 *   shared: Record<string, string>,
 * }} ResolvedTheme
 */

/** @type {ThemeDesign} */
export const defaultDesign = {
  base: 'neutral',
  brand: 'base',
  chart: 'default',
  font: 'default',
  heading: 'body',
  mono: 'default-mono',
  radius: 0.625,
  shadow: 'default',
  spacing: 'default',
  highlight: 'subtle',
  colors: { light: {}, dark: {} },
};

/** @template {string} T @param {unknown} value @param {readonly T[]} allowed @param {T} fallback @returns {T} */
const oneOf = (value, allowed, fallback) => (allowed.includes(/** @type {T} */ (value)) ? /** @type {T} */ (value) : fallback);

/** @param {unknown} value @returns {string | null} */
const colorOf = (value) => (typeof value === 'string' ? normalizeColor(value) : null);

/** @param {unknown} value @param {string} fallback */
function fontOf(value, fallback) {
  if (typeof value === 'string') return fonts.some((font) => font.id === value) ? value : fallback;
  const { name, source } = /** @type {Record<string, unknown>} */ (value ?? {});
  if (typeof name !== 'string') return fallback;
  const clean = name.replace(/[^\p{L}\p{N} .&+()_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!clean) return fallback;
  return { name: clean, source: oneOf(source, ['fontsource-variable', 'fontsource', 'own'], 'own') };
}

/** @param {unknown} value */
function colorsOf(value) {
  /** @type {Record<string, string>} */
  const result = {};
  const given = /** @type {Record<string, unknown>} */ (value ?? {});
  for (const name of tokenNames) {
    const color = colorOf(given[name]);
    if (color) result[name] = color;
  }
  return result;
}

/**
 * Fills in what is missing, clamps what is out of range and drops what is
 * unknown. Never throws.
 * @param {unknown} [partial]
 * @returns {ThemeDesign}
 */
export function normalizeDesign(partial) {
  const input = /** @type {Record<string, any>} */ (partial && typeof partial === 'object' ? partial : {});
  const baseIds = baseColors.map((base) => base.id);
  const brandIds = brandColors.map((brand) => brand.id);

  /** @type {ThemeDesign['base']} */
  let base = oneOf(input.base, baseIds, 'neutral');
  if (input.base && typeof input.base === 'object' && colorOf(input.base.tint)) base = { tint: /** @type {string} */ (colorOf(input.base.tint)) };

  /** @type {ThemeDesign['brand']} */
  let brand = oneOf(input.brand, /** @type {const} */ (['base', ...brandIds]), 'base');
  if (input.brand && typeof input.brand === 'object' && colorOf(input.brand.light)) {
    brand = { light: /** @type {string} */ (colorOf(input.brand.light)), ...(colorOf(input.brand.dark) && { dark: /** @type {string} */ (colorOf(input.brand.dark)) }) };
  }

  /** @type {ThemeDesign['chart']} */
  let chart = oneOf(input.chart, /** @type {const} */ (['default', 'brand', 'base', ...brandIds]), 'default');
  if (input.chart && typeof input.chart === 'object' && colorOf(input.chart.color)) chart = { color: /** @type {string} */ (colorOf(input.chart.color)) };

  const radius = typeof input.radius === 'number' && Number.isFinite(input.radius) ? input.radius : defaultDesign.radius;
  const stops = Math.round(Math.min(radiusMax, Math.max(0, radius)) / radiusStep);

  return /** @type {ThemeDesign} */ ({
    base,
    brand,
    chart,
    font: fontOf(input.font, 'default'),
    heading: input.heading === 'body' ? 'body' : fontOf(input.heading, 'body'),
    mono: fontOf(input.mono, 'default-mono'),
    radius: +(stops * radiusStep).toFixed(3),
    shadow: oneOf(input.shadow, shadows.map((shadow) => shadow.id), 'default'),
    spacing: oneOf(input.spacing, spacings.map((spacing) => spacing.id), 'default'),
    highlight: oneOf(input.highlight, ['subtle', 'bold'], 'subtle'),
    colors: { light: colorsOf(input.colors?.light), dark: colorsOf(input.colors?.dark) },
  });
}

/**
 * @param {ThemeDesign} design @param {'light' | 'dark'} mode
 * @returns {Record<string, string>}
 */
function resolveMode(design, mode) {
  const { base, brand, chart, highlight, colors } = design;
  const gray = typeof base === 'object' ? tintedBase(base.tint)[mode] : /** @type {Record<string, string>} */ (baseColors.find((entry) => entry.id === base)?.[mode]);
  /** @type {Record<string, string>} */
  const tokens = { ...gray, 'destructive-foreground': destructiveForeground };
  const background = tokens.background;

  /** @type {string | undefined} */
  let ownColor;
  if (typeof brand === 'object') {
    ownColor = mode === 'dark' ? (brand.dark ?? darkBrand(brand.light, background)) : brand.light;
    Object.assign(tokens, brandTokens(ownColor, background));
  } else if (brand !== 'base') {
    Object.assign(tokens, brandColors.find((entry) => entry.id === brand)?.[mode]);
  }

  if (chart === 'default') {
    libraryCharts[mode].forEach((color, index) => (tokens[`chart-${index + 1}`] = color));
  } else if (chart !== 'base') {
    const colors =
      typeof chart === 'object'
        ? chartRamp(chart.color)
        : chart === 'brand'
          ? ownColor
            ? chartRamp(ownColor)
            : brandColors.find((entry) => entry.id === brand)?.charts
          : brandColors.find((entry) => entry.id === chart)?.charts;
    colors?.forEach((color, index) => (tokens[`chart-${index + 1}`] = color));
  }

  if (highlight === 'bold') {
    tokens.accent = tokens.primary;
    tokens['accent-foreground'] = tokens['primary-foreground'];
    tokens['sidebar-accent'] = tokens['sidebar-primary'];
    tokens['sidebar-accent-foreground'] = tokens['sidebar-primary-foreground'];
  }

  const byHand = colors[mode];
  Object.assign(tokens, byHand);
  // Text we chose must read on its surface, also on a surface you set by hand.
  // The text you set yourself is left alone, and the page warns about it.
  // shadcn's own pairs for some brand colors are under 4.5:1 (its yellow sidebar button is 1.85:1), so those are checked too.
  const brandSurfaces = brand !== 'base' || highlight === 'bold' ? ['primary', 'sidebar-primary', 'accent', 'sidebar-accent'] : [];
  const surfaces = typeof base === 'object' ? undefined : [...Object.keys(byHand), ...brandSurfaces];
  fixText(tokens, tokens.background, Object.keys(byHand), surfaces);
  return tokens;
}

/** @param {number} rem */
const remText = (rem) => (rem === 0 ? '0' : `${rem}rem`);

/**
 * Everything the design makes: colors for both modes, and the tokens that
 * are the same in both (radius, and fonts, shadows and spacing when they
 * differ from `tokens.css`). Token names have no `--`.
 * @param {unknown} design
 * @returns {ResolvedTheme}
 */
export function resolveTheme(design) {
  const tidy = normalizeDesign(design);
  /** @type {Record<string, string>} */
  const shared = { radius: remText(tidy.radius) };
  if (tidy.font !== 'default') shared['font-sans'] = fontStack(tidy.font, 'sans');
  if (tidy.mono !== 'default-mono') shared['font-mono'] = fontStack(tidy.mono, 'mono');
  if (tidy.heading !== 'body') shared['font-heading'] = fontStack(tidy.heading, 'sans');
  if (tidy.shadow !== 'default') {
    const shadow = shadows.find((entry) => entry.id === tidy.shadow);
    for (const [size, value] of Object.entries(shadow?.values ?? {})) shared[`shadow-${size}`] = value;
  }
  if (tidy.spacing !== 'default') {
    const { factor } = /** @type {{ factor: number }} */ (spacings.find((entry) => entry.id === tidy.spacing));
    for (const [step, px] of Object.entries(spacingScale)) shared[`spacing-${step}`] = scaleSpacing(px, factor);
  }
  return { light: resolveMode(tidy, 'light'), dark: resolveMode(tidy, 'dark'), shared };
}
