/**
 * shadcn/ui's preset codes (from ui.shadcn.com/create): the codec in
 * `packages/registry/src/preset/preset.ts`, MIT, see THIRD-PARTY-NOTICES.md.
 * A code is a letter for its version, then base62 of one integer made of
 * bit fields. The lists below must keep shadcn's order.
 */
import { baseColors, brandColors } from './palettes.mjs';

const styles = ['nova', 'vega', 'maia', 'lyra', 'mira', 'luma', 'sera', 'rhea'];
const grays = ['neutral', 'stone', 'zinc', 'gray', 'mauve', 'olive', 'mist', 'taupe'];
const themes = ['neutral', 'stone', 'zinc', 'gray', 'amber', 'blue', 'cyan', 'emerald', 'fuchsia', 'green', 'indigo', 'lime', 'orange', 'pink', 'purple', 'red', 'rose', 'sky', 'teal', 'violet', 'yellow', 'mauve', 'olive', 'mist', 'taupe'];
const iconLibraries = ['lucide', 'hugeicons', 'tabler', 'phosphor', 'remixicon'];
const fontIds = ['inter', 'noto-sans', 'nunito-sans', 'figtree', 'roboto', 'raleway', 'dm-sans', 'public-sans', 'outfit', 'jetbrains-mono', 'geist', 'geist-mono', 'lora', 'merriweather', 'playfair-display', 'noto-serif', 'roboto-slab', 'oxanium', 'manrope', 'space-grotesk', 'montserrat', 'ibm-plex-sans', 'source-sans-3', 'instrument-sans', 'eb-garamond', 'instrument-serif'];
const radii = ['default', 'none', 'small', 'medium', 'large'];
const accents = ['subtle', 'bold'];
const menuColors = ['default', 'inverted', 'default-translucent', 'inverted-translucent'];

/** Lowest bit first. `since` is the version that added the field. */
const fields = [
  { key: 'menuColor', values: menuColors, bits: 3 },
  { key: 'menuAccent', values: accents, bits: 3 },
  { key: 'radius', values: radii, bits: 4 },
  { key: 'font', values: fontIds, bits: 6 },
  { key: 'iconLibrary', values: iconLibraries, bits: 6 },
  { key: 'theme', values: themes, bits: 6 },
  { key: 'baseColor', values: grays, bits: 6 },
  { key: 'style', values: styles, bits: 6 },
  { key: 'chartColor', values: themes, bits: 6, since: 'b' },
  { key: 'fontHeading', values: ['inherit', ...fontIds], bits: 5, since: 'b' },
];

const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Before version b, a base color's charts were borrowed from these colors. */
const v1Charts = { neutral: 'blue', stone: 'lime', zinc: 'amber', mauve: 'emerald', olive: 'violet', mist: 'rose', taupe: 'cyan' };

/** @param {string} text */
export function looksLikeShadcnCode(text) {
  return /^[ab][0-9A-Za-z]{1,9}$/.test(text);
}

/**
 * @param {string} code
 * @returns {Record<string, string> | null} the fields by name, or null when it is no code
 */
export function decodePreset(code) {
  if (!looksLikeShadcnCode(code)) return null;
  let bits = 0n;
  for (const char of code.slice(1)) bits = bits * 62n + BigInt(alphabet.indexOf(char));
  /** @type {Record<string, string>} */
  const result = {};
  let offset = 0n;
  for (const field of fields) {
    if (field.since === 'b' && code[0] === 'a') continue;
    const index = Number((bits >> offset) & ((1n << BigInt(field.bits)) - 1n));
    result[field.key] = index < field.values.length ? field.values[index] : field.values[0];
    offset += BigInt(field.bits);
  }
  if (code[0] === 'a') result.fontHeading = 'inherit';
  return result;
}

const radiusRem = { default: 0.625, none: 0, small: 0.45, medium: 0.625, large: 0.875 };

/**
 * What a shadcn code carries over: gray, brand color, charts, fonts, radius and
 * menu accent. The rest is `shadcnExtras`.
 * @param {string} code
 * @returns {object | null} a partial design
 */
export function designFromPreset(code) {
  const preset = decodePreset(code);
  if (!preset) return null;
  const isBrand = (/** @type {string} */ id) => brandColors.some((brand) => brand.id === id);
  const isGray = (/** @type {string} */ id) => baseColors.some((base) => base.id === id);
  const base = isGray(preset.baseColor) ? preset.baseColor : 'neutral';
  const brand = isBrand(preset.theme) ? preset.theme : 'base';
  let chart = 'base';
  if (code[0] === 'a') chart = isBrand(preset.theme) ? 'brand' : (v1Charts[/** @type {keyof typeof v1Charts} */ (base)] ?? 'base');
  else if (isBrand(preset.chartColor)) chart = preset.chartColor === brand ? 'brand' : preset.chartColor;
  // These two styles have square corners whatever the radius says.
  const square = preset.style === 'lyra' || preset.style === 'sera';
  return {
    base,
    brand,
    chart,
    font: preset.font,
    heading: preset.fontHeading === 'inherit' ? 'body' : preset.fontHeading,
    radius: square ? 0 : radiusRem[/** @type {keyof typeof radiusRem} */ (preset.radius)],
    highlight: preset.menuAccent,
  };
}

/**
 * What a shadcn code sets that a theme here has no place for. See `shadcnExtras`.
 * @param {string} code
 * @returns {string[]}
 */
export function extrasOf(code) {
  const preset = decodePreset(code);
  if (!preset) return [];
  return [`style: ${preset.style}`, `icon library: ${preset.iconLibrary}`, `menu color: ${preset.menuColor}`];
}
