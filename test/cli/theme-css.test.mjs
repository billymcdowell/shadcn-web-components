import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colorTokens, defaultDesign, normalizeColor, normalizeDesign, parseThemeCss, resolveTheme, ThemeCssError, themeCss } from '../../cli/lib/theme/index.mjs';
import { lightTokens } from './tokens-css.mjs';
import { randomDesign } from './theme-random.mjs';

/** The theme with every color in its stored form, to compare themes made different ways. */
function tidy(design) {
  const theme = resolveTheme(design);
  const colors = (mode) => Object.fromEntries(Object.entries(theme[mode]).map(([name, value]) => [name, normalizeColor(value)]));
  return { light: colors('light'), dark: colors('dark'), shared: theme.shared };
}

// What ui.shadcn.com/themes copies for the blue theme on neutral.
const shadcnExport = `
:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.488 0.243 264.376);
  --primary-foreground: oklch(0.97 0.014 254.604);
  --secondary: oklch(0.967 0.001 286.375);
  --secondary-foreground: oklch(0.21 0.006 285.885);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
  --chart-1: oklch(0.809 0.105 251.813);
  --chart-2: oklch(0.623 0.214 259.815);
  --chart-3: oklch(0.546 0.245 262.881);
  --chart-4: oklch(0.488 0.243 264.376);
  --chart-5: oklch(0.424 0.199 265.638);
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.145 0 0);
  --sidebar-primary: oklch(0.546 0.245 262.881);
  --sidebar-primary-foreground: oklch(0.97 0.014 254.604);
  --sidebar-accent: oklch(0.97 0 0);
  --sidebar-accent-foreground: oklch(0.205 0 0);
  --sidebar-border: oklch(0.922 0 0);
  --sidebar-ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.424 0.199 265.638);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
}
`;

test('a theme from ui.shadcn.com comes out as a short design, not as sixty colors', () => {
  const { design, ignored } = parseThemeCss(shadcnExport);
  assert.equal(design.base, 'neutral');
  assert.equal(design.brand, 'blue');
  assert.deepEqual(ignored, []);
  assert.equal(design.radius, 0.625);
  assert.ok(Object.keys(design.colors.light).length <= 2, JSON.stringify(design.colors.light));
  assert.equal(resolveTheme(design).light.primary, 'oklch(0.488 0.243 264.376)');
});

test('the library default, written out and read back, is the default design', () => {
  const css = `:root {\n  --radius: 0.625rem;\n}\n:root, .light { ${Object.entries(lightTokens).filter(([name]) => colorTokens.some((t) => t.name === name)).map(([n, v]) => `--${n}: ${v};`).join(' ')} }`;
  const { design } = parseThemeCss(css);
  assert.deepEqual(design, defaultDesign);
});

// What tweakcn exports: extra shadow, tracking and spacing variables, a @theme block, fonts.
const tweakcn = `
:root {
  --background: oklch(0.9824 0.0013 286.3757);
  --foreground: oklch(0.3211 0 0);
  --primary: oklch(0.6397 0.172 36.4421);
  --primary-foreground: oklch(1 0 0);
  --radius: 0.5rem;
  --font-sans: Inter, sans-serif;
  --font-serif: Source Serif 4, serif;
  --font-mono: JetBrains Mono, monospace;
  --shadow-2xs: 0px 1px 2px 0px hsl(0 0% 0% / 0.05);
  --shadow-sm: 0px 1px 2px 0px hsl(0 0% 0% / 0.1);
  --tracking-normal: 0em;
  --spacing: 0.25rem;
}
.dark {
  --background: oklch(0.2 0 0);
  --primary: oklch(0.7 0.17 36);
}
@theme inline {
  --color-background: var(--background);
  --font-sans: var(--font-sans);
  --radius-sm: calc(var(--radius) - 4px);
}
`;

test('a tweakcn export is read, and what we have no place for is named', () => {
  const { design, ignored } = parseThemeCss(tweakcn);
  assert.equal(design.radius, 0.5);
  assert.equal(design.font, 'inter');
  assert.deepEqual(design.mono, 'jetbrains-mono');
  assert.equal(resolveTheme(design).light.primary, 'oklch(0.64 0.172 36.4)');
  assert.equal(resolveTheme(design).dark.primary, 'oklch(0.7 0.17 36)');
  assert.deepEqual(ignored.sort(), ['--font-serif', '--shadow-2xs', '--shadow-sm', '--spacing', '--tracking-normal']);
});

test('our own output reads back to the same theme', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const design = randomDesign(seed);
    const css = themeCss(design, { header: `Made by the designer. ${seed}`, imports: ['@fontsource-variable/inter'] });
    const { design: back, ignored } = parseThemeCss(css);
    assert.deepEqual(tidy(back), tidy(design), `seed ${seed}`);
    assert.deepEqual(ignored, [], `seed ${seed}`);
  }
});

test('comments, minified CSS, @layer and other selectors do not matter', () => {
  const minified = themeCss({ brand: 'rose', radius: 0.25 }).replace(/\s+/g, ' ').replace(/ ?([{};:,]) ?/g, '$1');
  const layered = `@layer base { ${themeCss({ brand: 'rose', radius: 0.25 })} }`;
  const commented = `/* a } tricky { comment */ ${themeCss({ brand: 'rose', radius: 0.25 })} /* :root { --primary: red; } */`;
  const expected = tidy({ brand: 'rose', radius: 0.25 });
  for (const css of [minified, layered, commented]) assert.deepEqual(tidy(parseThemeCss(css).design), expected);
  const other = parseThemeCss(`.card { --primary: red; } html[data-theme='dark'] { --primary: #fff } :root { --primary: #112233 }`);
  assert.equal(other.design.colors.light.primary, '#112233');
});

test('a Tailwind 3 theme with bare channels is converted and said so', () => {
  const css = `@layer base { :root { --background: 0 0% 100%; --foreground: 222.2 84% 4.9%; --primary: 221.2 83.2% 53.3%; --radius: 0.5rem; } .dark { --background: 222.2 84% 4.9%; --primary: 217.2 91.2% 59.8%; } }`;
  const { design, notes } = parseThemeCss(css);
  assert.match(notes.join(' '), /Tailwind 3/);
  assert.equal(design.colors.light.primary, '#2563eb');
  assert.equal(design.colors.dark.primary, '#3b82f6');
  assert.equal(design.radius, 0.5);
});

test('fonts: our names, the system, and a font of your own', () => {
  const read = (value) => parseThemeCss(`:root { --font-sans: ${value}; --radius: 1rem }`).design.font;
  assert.equal(read("'Inter Variable', system-ui, sans-serif"), 'inter');
  assert.equal(read('ui-sans-serif, system-ui'), 'system');
  assert.deepEqual(read("'Space Mono', monospace"), { name: 'Space Mono', source: 'own' });
  assert.equal(read('var(--other)'), 'default');
});

test('CSS with no theme in it is refused in words for people', () => {
  for (const css of ['', 'body { color: red }', '/* nothing */', 'not css at all']) assert.throws(() => parseThemeCss(css), ThemeCssError);
  assert.throws(() => parseThemeCss('hello'), /No theme found/);
});

test('themeCss writes every token, in the selectors tokens.css uses', () => {
  const css = themeCss(normalizeDesign({ brand: 'blue' }), { header: 'Theme w1abc */ evil' });
  assert.match(css, /^\/\*\nTheme w1abc \* \/ evil\n\*\/\n\n:root \{/);
  assert.match(css, /:root,\n\.light,\n\[data-theme='light'\] \{/);
  assert.match(css, /\.dark,\n\[data-theme='dark'\] \{/);
  for (const { name } of colorTokens) assert.equal(css.split(`  --${name}:`).length, 3, name);
  assert.match(themeCss(defaultDesign, { imports: ['@fontsource-variable/inter', 'https://cdn.jsdelivr.net/npm/x@6/index.css'] }), /^@import '@fontsource-variable\/inter';\n@import 'https:\/\/cdn\.jsdelivr\.net\/npm\/x@6\/index\.css';\n/);
});
