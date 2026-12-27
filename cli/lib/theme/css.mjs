/**
 * A design as CSS, and CSS as a design. The CSS is plain, unlayered and
 * complete, so people can edit it by hand.
 */
import { normalizeColor } from './color.mjs';
import { normalizeDesign, resolveTheme } from './design.mjs';
import { fontFromFamily } from './fonts.mjs';
import { scaleSpacing, shadows, spacingScale, spacings } from './options.mjs';
import { baseColors, brandColors } from './palettes.mjs';
import { tokenNames } from './tokens.mjs';

export class ThemeCssError extends Error {
  name = 'ThemeCssError';
}

/** @param {Record<string, string>} values */
const declarations = (values) =>
  Object.entries(values)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join('\n');

/**
 * The CSS for a design: every color token in both modes, so each can be edited.
 * It goes after `tokens.css`.
 * @param {import('./design.mjs').ThemeDesign} design
 * @param {{ header?: string, imports?: string[] }} [options] `header` becomes a comment on top;
 *   each of `imports` (a package name or a URL) becomes an `@import`
 */
export function themeCss(design, { header, imports = [] } = {}) {
  const { light, dark, shared } = resolveTheme(design);
  const parts = [
    ...(header ? [`/*\n${header.replaceAll('*/', '* /').trim()}\n*/`] : []),
    ...(imports.length ? [imports.map((spec) => `@import '${spec}';`).join('\n')] : []),
    `:root {\n${declarations(shared)}\n}`,
    `:root,\n.light,\n[data-theme='light'] {\n${declarations(light)}\n}`,
    `.dark,\n[data-theme='dark'] {\n${declarations(dark)}\n}`,
  ];
  return `${parts.join('\n\n')}\n`;
}

/** Index of the end of what starts at `from`, up to a character outside quotes and brackets. @param {string} text @param {number} from @param {string} stops */
function scan(text, from, stops) {
  let depth = 0;
  let quote = '';
  for (let i = from; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (depth <= 0 && stops.includes(char)) return i;
  }
  return text.length;
}

/** @param {string} text @param {number} open index of `{` */
function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const end = scan(text, i, '{}');
    if (end >= text.length) return text.length;
    i = end;
    depth += text[i] === '{' ? 1 : -1;
    if (depth === 0) return i;
  }
  return text.length;
}

const maxLength = 200_000;
const maxDepth = 12;

/** The text without its comments, in one pass. @param {string} text */
function withoutComments(text) {
  let result = '';
  let from = 0;
  for (let open = text.indexOf('/*'); open !== -1; open = text.indexOf('/*', from)) {
    result += text.slice(from, open);
    const close = text.indexOf('*/', open + 2);
    if (close === -1) return result;
    from = close + 2;
  }
  return result + text.slice(from);
}

/** The parts of a rule's body between top-level semicolons. @param {string} body */
function declarationList(body) {
  const parts = [];
  for (let i = 0; i < body.length; ) {
    const end = scan(body, i, ';');
    parts.push(body.slice(i, end));
    i = end + 1;
  }
  return parts;
}

/**
 * The style rules of a stylesheet, at any depth in `@layer` and the like.
 * `@theme` blocks are left out: they only point at the variables.
 * @param {string} css
 * @returns {{ selector: string, body: string }[]}
 */
function rules(css, depth = 0) {
  if (depth > maxDepth) throw new ThemeCssError('This CSS is nested too deeply to be a theme. Paste only the :root and .dark blocks.');
  /** @type {{ selector: string, body: string }[]} */
  const found = [];
  let i = 0;
  while (i < css.length) {
    const end = scan(css, i, '{;');
    if (css[end] !== '{') {
      i = end + 1;
      continue;
    }
    const prelude = css.slice(i, end).trim();
    const close = closing(css, end);
    const body = css.slice(end + 1, close);
    if (!prelude.startsWith('@')) found.push({ selector: prelude, body });
    else if (!/^@theme\b/.test(prelude)) found.push(...rules(body, depth + 1));
    i = close + 1;
  }
  return found;
}

/** The first family of a font stack. @param {string | undefined} stack */
const firstFamily = (stack) => (stack === undefined ? undefined : stack.slice(0, scan(stack, 0, ',')).trim());

const lightSelector = /^(:root|html|body|\.light|\[data-theme=['"]?light['"]?\]|:root\.light|html\.light)$/;
const darkSelector = /^(\.dark|\[data-theme=['"]?dark['"]?\]|:root\.dark|html\.dark|:root\[data-theme=['"]?dark['"]?\])$/;

/** Tailwind 3 themes write a color as bare `H S% L%`. */
const channels = /^(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%$/;

/**
 * Reads a theme copied from ui.shadcn.com, tweakcn or `themeCss`.
 * @param {string} text
 * @returns {{ design: import('./design.mjs').ThemeDesign, ignored: string[], notes: string[] }}
 */
export function parseThemeCss(text) {
  if (String(text).length > maxLength) throw new ThemeCssError('This is more than a theme. Paste only the :root and .dark blocks.');
  const css = withoutComments(String(text));
  /** @type {Record<'light' | 'dark', Record<string, string>>} */
  const vars = { light: {}, dark: {} };
  for (const { selector, body } of rules(css)) {
    const selectors = selector.split(',').map((part) => part.trim());
    const modes = /** @type {const} */ (['light', 'dark']).filter((mode) => selectors.some((s) => (mode === 'light' ? lightSelector : darkSelector).test(s)));
    for (const declaration of declarationList(body)) {
      const match = /^\s*--([\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(declaration);
      for (const mode of modes) if (match) vars[mode][match[1]] = match[2].replace(/\s*!important$/, '');
    }
  }

  /** @type {string[]} */
  const ignored = [];
  /** @type {string[]} */
  const notes = [];
  /** @type {Record<string, any>} */
  const design = { colors: { light: {}, dark: {} } };
  const named = new Set();
  /** @type {Record<'light' | 'dark', Record<string, string>>} */
  const parsed = { light: {}, dark: {} };
  let bare = false;

  for (const mode of /** @type {const} */ (['light', 'dark'])) {
    for (const name of tokenNames) {
      let value = vars[mode][name];
      if (value === undefined) continue;
      named.add(name);
      const channel = channels.exec(value);
      if (channel) {
        bare = true;
        value = `hsl(${channel[1]} ${channel[2]}% ${channel[3]}%)`;
      }
      const color = normalizeColor(value);
      if (color) parsed[mode][name] = color;
      else ignored.push(`--${name}`);
    }
  }
  if (bare) notes.push('This is a Tailwind 3 theme, which writes colors as bare HSL numbers. They were turned into colors.');

  const all = { ...vars.dark, ...vars.light };
  const rest = (/** @type {string} */ name) => all[name];
  const radius = /^([\d.]+)(rem|px|em)?$/.exec(rest('radius') ?? '');
  if (radius) design.radius = (Number(radius[1]) * (radius[2] === 'px' ? 1 / 16 : 1));
  for (const [key, name] of /** @type {const} */ ([['font', 'font-sans'], ['mono', 'font-mono'], ['heading', 'font-heading']])) {
    const first = firstFamily(rest(name))?.replace(/^['"]|['"]$/g, '');
    if (first && !first.startsWith('var(')) design[key] = fontFromFamily(first);
  }

  const squash = (/** @type {string} */ value) => value.replace(/\s+/g, ' ').trim();
  const shadowSet = shadows.find((set) => Object.entries(set.values).every(([size, value]) => squash(rest(`shadow-${size}`) ?? '') === value));
  if (shadowSet && rest('shadow-sm')) design.shadow = shadowSet.id;
  const spacingSet = spacings.find((set) => Object.entries(spacingScale).every(([step, px]) => rest(`spacing-${step}`) === scaleSpacing(px, set.factor)));
  if (spacingSet && rest('spacing-1')) design.spacing = spacingSet.id;

  const used = new Set([...named, 'radius', 'font-sans', 'font-mono', 'font-heading', ...(design.shadow ? ['sm', 'md', 'lg', 'xl'].map((s) => `shadow-${s}`) : []), ...(design.spacing ? Object.keys(spacingScale).map((s) => `spacing-${s}`) : [])]);
  for (const name of new Set([...Object.keys(vars.light), ...Object.keys(vars.dark)])) {
    if (!used.has(name) && !ignored.includes(`--${name}`)) ignored.push(`--${name}`);
  }

  if (!Object.keys(parsed.light).length && !Object.keys(parsed.dark).length && design.radius === undefined && !design.font && !design.mono) {
    throw new ThemeCssError('No theme found in this CSS. Paste the :root block, and the .dark block if there is one, from ui.shadcn.com/themes or from tweakcn.');
  }
  if (!Object.keys(parsed.dark).length && Object.keys(parsed.light).length) notes.push('There is no .dark block, so dark mode keeps its default colors.');

  Object.assign(design, closestDesign(parsed));
  return { design: normalizeDesign(design), ignored, notes };
}

/**
 * The gray, brand color, charts and menu accent that match the colors best,
 * and the colors that still differ as hand-set ones. A theme copied from
 * shadcn comes out as a short design, not 60 colors.
 * @param {Record<'light' | 'dark', Record<string, string>>} parsed
 */
function closestDesign(parsed) {
  const brandIds = ['base', ...brandColors.map((brand) => brand.id)];
  const grayTokens = ['background', 'foreground', 'card', 'popover', 'secondary', 'muted', 'muted-foreground', 'border', 'input', 'ring', 'sidebar', 'sidebar-border', 'sidebar-ring'];
  /** The design in `choices` that agrees with most of the named colors; the first wins a tie. */
  const closest = (/** @type {object[]} */ choices, /** @type {string[]} */ only = []) => {
    let best = { misses: Infinity, design: normalizeDesign(choices[0]), theme: resolveTheme(choices[0]) };
    for (const choice of choices) {
      const design = normalizeDesign(choice);
      const theme = resolveTheme(design);
      let misses = 0;
      for (const mode of /** @type {const} */ (['light', 'dark'])) {
        for (const [name, value] of Object.entries(parsed[mode])) {
          if ((!only.length || only.includes(name)) && normalizeColor(theme[mode][name]) !== value) misses++;
        }
      }
      if (misses < best.misses) best = { misses, design, theme };
    }
    return best;
  };
  // One part at a time: the gray from the gray tokens, then the brand color, the charts, the accent.
  const base = closest(baseColors.map((entry) => ({ base: entry.id })), grayTokens).design.base;
  const brand = closest(brandIds.map((id) => ({ base, brand: id })), ['primary', 'primary-foreground', 'sidebar-primary', 'sidebar-primary-foreground']).design.brand;
  const charts = brand === 'base' ? ['default', 'base'] : ['default', 'base', 'brand'];
  const chart = closest(charts.map((id) => ({ base, brand, chart: id })), ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5']).design.chart;
  const { design, theme } = closest([{ base, brand, chart }, { base, brand, chart, highlight: 'bold' }]);
  const colors = { light: /** @type {Record<string, string>} */ ({}), dark: /** @type {Record<string, string>} */ ({}) };
  for (const mode of /** @type {const} */ (['light', 'dark'])) {
    for (const [name, value] of Object.entries(parsed[mode])) if (normalizeColor(theme[mode][name]) !== value) colors[mode][name] = value;
  }
  return { base: design.base, brand: design.brand, chart: design.chart, highlight: design.highlight, colors };
}

const themedSelector = /^(?::root|html)?(?:\.(?:dark|light)|\[data-theme[^\]]*\])*$/;

/**
 * The custom properties a stylesheet sets on `:root`, `html`, `.dark`, `.light` or `[data-theme]`,
 * in the order they come. Empty when the text is too large or too deep to read.
 * @param {string} text
 * @returns {string[]}
 */
export function themedVariables(text) {
  if (text.length > 1_000_000) return [];
  try {
    return rules(withoutComments(text))
      .filter(({ selector }) => selector.split(',').some((part) => part.trim() !== '' && themedSelector.test(part.trim())))
      .flatMap(({ body }) => declarationList(body).map((declaration) => /^\s*--([\w-]+)\s*:/.exec(declaration)?.[1]).filter(Boolean));
  } catch {
    return [];
  }
}
