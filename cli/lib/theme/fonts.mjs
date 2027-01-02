/**
 * Fonts: the ones shadcn/ui offers, the library's own default, and the
 * computer's system fonts. Append-only, because codes hold the index.
 */

/** @typedef {{ id: string, title: string, kind: 'sans' | 'serif' | 'mono', family: string, package: string | null, weight?: readonly string[] }} Font */
/** @typedef {{ name: string, source: 'fontsource-variable' | 'fontsource' | 'own' }} CustomFont */
/** @typedef {string | CustomFont} FontChoice */

/** Fontsource's major version at the time of writing; the CSS URLs stay on it. */
export const fontsourceMajor = 6;

/** What follows a font in a stack. The sans and mono ones are the library's own. */
const fallbacks = {
  sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  serif: "ui-serif, Georgia, Cambria, 'Times New Roman', Times, serif",
  mono: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
};

export const fonts = /** @satisfies {readonly Font[]} */ (/** @type {const} */ ([
  // `tokens.css` names Geist and loads nothing: the page brings it, or the system font shows.
  { id: 'default', title: 'Library default', kind: 'sans', family: 'Geist', package: null },
  { id: 'default-mono', title: 'Library default', kind: 'mono', family: 'Geist Mono', package: null },
  { id: 'inter', title: 'Inter', kind: 'sans', family: 'Inter Variable', package: '@fontsource-variable/inter' },
  { id: 'noto-sans', title: 'Noto Sans', kind: 'sans', family: 'Noto Sans Variable', package: '@fontsource-variable/noto-sans' },
  { id: 'nunito-sans', title: 'Nunito Sans', kind: 'sans', family: 'Nunito Sans Variable', package: '@fontsource-variable/nunito-sans' },
  { id: 'figtree', title: 'Figtree', kind: 'sans', family: 'Figtree Variable', package: '@fontsource-variable/figtree' },
  { id: 'roboto', title: 'Roboto', kind: 'sans', family: 'Roboto Variable', package: '@fontsource-variable/roboto' },
  { id: 'raleway', title: 'Raleway', kind: 'sans', family: 'Raleway Variable', package: '@fontsource-variable/raleway' },
  { id: 'dm-sans', title: 'DM Sans', kind: 'sans', family: 'DM Sans Variable', package: '@fontsource-variable/dm-sans' },
  { id: 'public-sans', title: 'Public Sans', kind: 'sans', family: 'Public Sans Variable', package: '@fontsource-variable/public-sans' },
  { id: 'outfit', title: 'Outfit', kind: 'sans', family: 'Outfit Variable', package: '@fontsource-variable/outfit' },
  { id: 'jetbrains-mono', title: 'JetBrains Mono', kind: 'mono', family: 'JetBrains Mono Variable', package: '@fontsource-variable/jetbrains-mono' },
  { id: 'geist', title: 'Geist', kind: 'sans', family: 'Geist Variable', package: '@fontsource-variable/geist' },
  { id: 'geist-mono', title: 'Geist Mono', kind: 'mono', family: 'Geist Mono Variable', package: '@fontsource-variable/geist-mono' },
  { id: 'lora', title: 'Lora', kind: 'serif', family: 'Lora Variable', package: '@fontsource-variable/lora' },
  { id: 'merriweather', title: 'Merriweather', kind: 'serif', family: 'Merriweather Variable', package: '@fontsource-variable/merriweather' },
  { id: 'playfair-display', title: 'Playfair Display', kind: 'serif', family: 'Playfair Display Variable', package: '@fontsource-variable/playfair-display' },
  { id: 'noto-serif', title: 'Noto Serif', kind: 'serif', family: 'Noto Serif Variable', package: '@fontsource-variable/noto-serif' },
  { id: 'roboto-slab', title: 'Roboto Slab', kind: 'serif', family: 'Roboto Slab Variable', package: '@fontsource-variable/roboto-slab' },
  { id: 'oxanium', title: 'Oxanium', kind: 'sans', family: 'Oxanium Variable', package: '@fontsource-variable/oxanium' },
  { id: 'manrope', title: 'Manrope', kind: 'sans', family: 'Manrope Variable', package: '@fontsource-variable/manrope' },
  { id: 'space-grotesk', title: 'Space Grotesk', kind: 'sans', family: 'Space Grotesk Variable', package: '@fontsource-variable/space-grotesk' },
  { id: 'montserrat', title: 'Montserrat', kind: 'sans', family: 'Montserrat Variable', package: '@fontsource-variable/montserrat' },
  { id: 'ibm-plex-sans', title: 'IBM Plex Sans', kind: 'sans', family: 'IBM Plex Sans Variable', package: '@fontsource-variable/ibm-plex-sans' },
  { id: 'source-sans-3', title: 'Source Sans 3', kind: 'sans', family: 'Source Sans 3 Variable', package: '@fontsource-variable/source-sans-3' },
  { id: 'instrument-sans', title: 'Instrument Sans', kind: 'sans', family: 'Instrument Sans Variable', package: '@fontsource-variable/instrument-sans' },
  { id: 'eb-garamond', title: 'EB Garamond', kind: 'serif', family: 'EB Garamond Variable', package: '@fontsource-variable/eb-garamond' },
  { id: 'instrument-serif', title: 'Instrument Serif', kind: 'serif', family: 'Instrument Serif', package: '@fontsource/instrument-serif', weight: ['400'] },  { id: 'system', title: 'System', kind: 'sans', family: '', package: null },
  { id: 'system-serif', title: 'System serif', kind: 'serif', family: '', package: null },
  { id: 'system-mono', title: 'System mono', kind: 'mono', family: '', package: null },
]));

/** @param {string} family */
const quote = (family) => (/^[A-Za-z-]+$/.test(family) ? family : `'${family}'`);

/** @param {string} name @returns {string} `Space Mono` becomes `space-mono` */
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** @param {FontChoice} font @returns {Font | undefined} */
function find(font) {
  return typeof font === 'string' ? fonts.find((entry) => entry.id === font) : undefined;
}

/** The family name the page must have for a font to show. @param {FontChoice} font */
export function fontFamily(font) {
  const known = find(font);
  if (known) return known.family;
  const { name, source } = /** @type {CustomFont} */ (font);
  return source === 'fontsource-variable' ? `${name} Variable` : name;
}

/**
 * The value of `--font-sans` and the like: the family, then fonts that stand in.
 * @param {FontChoice} font
 * @param {'sans' | 'serif' | 'mono'} [slot] what a font of your own falls back to
 */
export function fontStack(font, slot = 'sans') {
  const family = fontFamily(font);
  const rest = fallbacks[find(font)?.kind ?? slot];
  return family ? `${quote(family)}, ${rest}` : rest;
}

/** The npm package that holds the font, or null when nothing needs installing. @param {FontChoice} font */
export function fontPackage(font) {
  const known = find(font);
  if (known) return known.package;
  const { name, source } = /** @type {CustomFont} */ (font);
  if (source === 'own' || !slug(name)) return null;
  return `${source === 'fontsource' ? '@fontsource' : '@fontsource-variable'}/${slug(name)}`;
}

/**
 * The weights the components use besides the regular one: `--font-medium`,
 * `--font-semibold` and `--font-bold`.
 */
export const extraWeights = [500, 600, 700];

/**
 * The package of a font that has a CSS file for each weight, with only the
 * regular one in `index.css`. `null` for a variable font, which has them all in
 * one file, and for a font that needs no package.
 * @param {FontChoice} font
 */
export function weightedPackage(font) {
  return typeof font === 'object' && font.source === 'fontsource' ? fontPackage(font) : null;
}

/** Where jsDelivr has the package.json of a font package. @param {string} name */
export const fontManifestUrl = (name) => `https://cdn.jsdelivr.net/npm/${name}@${fontsourceMajor}/package.json`;

/** The extra weights that a font package has a CSS file for. @param {{ exports?: Record<string, unknown> }} manifest */
export const weightsInManifest = (manifest) => extraWeights.filter((weight) => manifest.exports?.[`./${weight}.css`] !== undefined);

/**
 * What a stylesheet imports for a font: its package, and the file of each extra weight.
 * @param {FontChoice} font @param {readonly number[]} [weights] of `extraWeights`, those the package has
 * @returns {string[]}
 */
export function fontImports(font, weights = []) {
  const name = fontPackage(font);
  return name ? [name, ...weights.map((weight) => `${name}/${weight}.css`)] : [];
}

/** The CSS file on jsDelivr, pinned to a major version. @param {FontChoice} font */
export const fontCssUrl = (font) => fontCssUrls(font)[0] ?? null;

/**
 * The same for every weight.
 * @param {FontChoice} font @param {readonly number[]} [weights]
 * @returns {string[]}
 */
export function fontCssUrls(font, weights = []) {
  const name = fontPackage(font);
  return name ? ['index', ...weights].map((file) => `https://cdn.jsdelivr.net/npm/${name}@${fontsourceMajor}/${file}.css`) : [];
}

/**
 * The font a family name in CSS stands for: a known one by title or family, or
 * a font of your own. A generic family such as `sans-serif` gives the system font of that kind.
 * @param {string} name
 * @returns {FontChoice}
 */
export function fontFromFamily(name) {
  const lower = name.toLowerCase();
  const known = fonts.find((font) => font.family && (font.family.toLowerCase() === lower || font.title.toLowerCase() === lower));
  if (known) return known.id;
  const variable = /^(.+) Variable$/i.exec(name);
  if (variable) return { name: variable[1], source: 'fontsource-variable' };
  if (/^(ui-)?serif$/.test(lower)) return 'system-serif';
  if (/^(ui-)?monospace$/.test(lower)) return 'system-mono';
  if (/^(ui-)?sans-serif$|^system-ui$|^-apple-system$/.test(lower)) return 'system';
  return { name, source: 'own' };
}
