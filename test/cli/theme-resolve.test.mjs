import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baseColors, brandColors, colorTokens, contrast, defaultDesign, fontStack, normalizeDesign, parseColor, resolveTheme, spacings, toHex } from '../../cli/lib/theme/index.mjs';
import { darkTokens } from './tokens-css.mjs';
import { randomDesign } from './theme-random.mjs';

const pairs = colorTokens.filter((token) => token.foreground).map((token) => [token.name, token.foreground]);
const hard = ['#ffeb3b', '#0a0a0a', '#ffffff', '#000000', '#0057ff', '#ff5a5f', '#7f7f7f', '#ffff00', '#00ff00', '#1a1a2e', 'oklch(0.62 0.19 255)'];

/** The pairs under 4.5:1 that the design itself chose, as `mode surface/text` */
function weakPairs(design) {
  const theme = resolveTheme(design);
  const weak = [];
  for (const mode of ['light', 'dark']) {
    for (const [surface, text] of pairs) {
      const byHand = design.colors[mode][text] !== undefined;
      // shadcn's own light gray has 4.35:1 to 4.4:1 for muted text, and `tokens.css` keeps it.
      const shadcns = text === 'muted-foreground' && typeof design.base === 'string';
      if (text === 'destructive-foreground' || byHand || shadcns) continue;
      if (contrast(theme[mode][text], theme[mode][surface], theme[mode].background) < 4.5) weak.push(`${mode} ${surface}/${text}`);
    }
  }
  return weak;
}

test('normalizeDesign fills in, clamps, drops the unknown, and never throws', () => {
  assert.deepEqual(normalizeDesign(), defaultDesign);
  assert.deepEqual(normalizeDesign(null), defaultDesign);
  assert.deepEqual(normalizeDesign('x'), defaultDesign);
  const odd = normalizeDesign({ base: 'purple', brand: { light: 'nonsense' }, radius: 9, spacing: 'huge', shadow: 3, colors: { light: { primary: 'red-ish', nope: '#fff', ring: '#FFF' } }, extra: true });
  assert.equal(odd.base, 'neutral');
  assert.equal(odd.brand, 'base');
  assert.equal(odd.radius, 1.5);
  assert.equal(odd.spacing, 'default');
  assert.equal(odd.shadow, 'default');
  assert.deepEqual(odd.colors.light, { ring: '#ffffff' });
  assert.equal(normalizeDesign({ radius: 0.3333 }).radius, 0.325);
  assert.equal(normalizeDesign({ radius: -3 }).radius, 0);
  assert.equal(normalizeDesign({ radius: Number.NaN }).radius, 0.625);
  assert.deepEqual(normalizeDesign({ font: { name: '  <b>Fira   Code</b> ', source: 'x' } }).font, { name: 'bFira Codeb', source: 'own' });
  for (const junk of [undefined, 1, [], { colors: 5 }, { font: { name: 5 } }, { base: { tint: 1 } }]) assert.doesNotThrow(() => resolveTheme(junk));
});

test('every base and brand resolves to every color token in both modes', () => {
  for (const base of baseColors) {
    for (const brand of ['base', ...brandColors.map((entry) => entry.id)]) {
      const theme = resolveTheme({ base: base.id, brand, chart: 'brand' });
      for (const { name } of colorTokens) {
        assert.ok(parseColor(theme.light[name]) && parseColor(theme.dark[name]), `${base.id} ${brand} ${name}`);
      }
    }
  }
});

test('a brand from the list changes the main action, its charts and the sidebar button', () => {
  const light = resolveTheme({ brand: 'blue', chart: 'brand' }).light;
  assert.equal(light.primary, 'oklch(0.488 0.243 264.376)');
  assert.equal(light['chart-1'], 'oklch(0.809 0.105 251.813)');
  assert.equal(resolveTheme({ brand: 'blue' }).light['chart-1'], resolveTheme(defaultDesign).light['chart-1']);
  assert.equal(resolveTheme({ chart: 'blue' }).light['chart-5'], 'oklch(0.424 0.199 265.638)');
  assert.equal(resolveTheme({ chart: 'base' }).light['chart-1'], 'oklch(0.87 0 0)');
});

test('a brand color of your own is exactly the primary, with readable text and a dark twin', () => {
  for (const color of hard) {
    const { light, dark } = resolveTheme({ brand: { light: color } });
    assert.equal(light.primary, normalizedForm(color), color);
    assert.equal(light['sidebar-primary'], light.primary);
    assert.ok(contrast(light['primary-foreground'], light.primary) >= 4.5, color);
    assert.ok(contrast(dark.primary, dark.background) >= 3, `${color} in dark`);
    assert.ok(contrast(dark['primary-foreground'], dark.primary, dark.background) >= 4.5, `${color} text in dark`);
    // The same color when it is good enough, otherwise lighter.
    if (contrast(color, dark.background) >= 3) assert.equal(dark.primary, light.primary);
    else assert.ok(parseColor(dark.primary).l > parseColor(color).l, color);
  }
  assert.equal(resolveTheme({ brand: { light: '#ffeb3b', dark: '#c9b200' } }).dark.primary, '#c9b200');
  assert.equal(resolveTheme({ brand: { light: '#0a0a0a' } }).dark.primary.startsWith('oklch('), true);
});

test('the first three chart colors from a color of your own are easy to tell apart', () => {
  const lightness = (color) => parseColor(color).l;
  // A dark green, as a brand, had a third color 0.065 away from the first.
  const colors = ['#0f6b4a', ...Array.from({ length: 101 }, (_, step) => `oklch(${step / 100} 0.1 160)`)];
  for (const color of colors) {
    const { light } = resolveTheme({ chart: { color } });
    const steps = [1, 2, 3, 4, 5].map((n) => lightness(light[`chart-${n}`]));
    const apart = (a, b) => Math.abs(steps[a] - steps[b]);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(apart(a, b) >= 0.135, `${color}: chart-${a + 1} and chart-${b + 1} are ${apart(a, b)} apart`);
    for (let i = 1; i < 5; i++) assert.ok(apart(i, i - 1) >= 0.0999, `${color}: chart-${i} and chart-${i + 1} are ${apart(i, i - 1)} apart`);
    for (let a = 0; a < 5; a++) for (let b = 0; b < a; b++) assert.ok(apart(a, b) >= 0.065, `${color}: chart-${b + 1} and chart-${a + 1} are ${apart(a, b)} apart`);
  }
});

function normalizedForm(color) {
  return color.startsWith('#') ? color : normalizeDesign({ brand: { light: color } }).brand.light;
}

test('charts from a color of your own start with that color and keep neighbors apart', () => {
  for (const color of ['#0057ff', '#ff5a5f', '#ffeb3b', '#0a0a0a']) {
    const design = { brand: { light: color }, chart: 'brand' };
    const theme = resolveTheme(design);
    for (const mode of ['light', 'dark']) {
      const tokens = theme[mode];
      assert.equal(tokens['chart-1'], tokens.primary, `${color} ${mode}`);
      const steps = [1, 2, 3, 4, 5].map((n) => parseColor(tokens[`chart-${n}`]));
      for (let i = 1; i < 5; i++) assert.ok(Math.abs(steps[i].l - steps[i - 1].l) >= 0.1, `${color} ${mode} chart-${i} and chart-${i + 1}`);
      assert.equal(new Set(steps.map((step) => step.l.toFixed(2))).size, 5, `${color} ${mode} five steps`);
    }
  }
  const { light } = resolveTheme({ chart: { color: '#0057ff' } });
  const hues = [2, 3, 4, 5].map((n) => parseColor(light[`chart-${n}`]));
  assert.equal(light['chart-1'], '#0057ff');
  assert.ok(hues.every((c) => Math.abs(c.h - parseColor('#0057ff').h) < 0.2));
  assert.deepEqual(resolveTheme({ brand: { light: '#0057ff' }, chart: 'brand' }).light, { ...resolveTheme({ brand: { light: '#0057ff' }, chart: { color: '#0057ff' } }).light });
  assert.equal(resolveTheme({ brand: 'blue', chart: 'brand' }).light['chart-1'], 'oklch(0.809 0.105 251.813)');
});

test('a tinted gray has the tint hue, the neutral lightness and readable text', () => {
  for (const tint of [...hard, '#808080']) {
    const design = { base: { tint } };
    const theme = resolveTheme(design);
    assert.deepEqual(weakPairs(normalizeDesign(design)), [], tint);
    const neutral = resolveTheme(defaultDesign);
    const { h, c } = parseColor(tint);
    if (c > 0.05) {
      const border = parseColor(theme.light.border);
      assert.ok(Math.abs(border.h - h) < 1 && border.c > 0.002, tint);
    }
    assert.ok(Math.abs(parseColor(theme.light.background).l - 1) < 1e-9);
    assert.ok(Math.abs(parseColor(theme.dark.card).l - parseColor(neutral.dark.card).l) < 0.002);
  }
  const gray = resolveTheme({ base: { tint: '#808080' } });
  // shadcn's 0.556 is a hair too faint on 0.97, so it is darkened a little, and stays a gray.
  assert.equal(gray.light['muted-foreground'], 'oklch(0.546 0 0)');
});

test('the highlight option makes the accent the primary', () => {
  const bold = resolveTheme({ brand: 'blue', highlight: 'bold' });
  assert.equal(bold.light.accent, bold.light.primary);
  assert.equal(bold.dark['accent-foreground'], bold.dark['primary-foreground']);
  assert.notEqual(resolveTheme({ brand: 'blue' }).light.accent, bold.light.accent);
});

test('colors set by hand win, and the text chosen for them still reads', () => {
  const theme = resolveTheme({ colors: { light: { primary: '#ffeb3b', 'card-foreground': '#fffff0' }, dark: { background: '#ffffff' } } });
  assert.equal(theme.light.primary, '#ffeb3b');
  assert.equal(theme.light['card-foreground'], '#fffff0');
  assert.ok(contrast(theme.light['primary-foreground'], '#ffeb3b') >= 4.5);
  assert.ok(contrast(theme.dark.foreground, '#ffffff') >= 4.5);
});

test('whatever is picked, no text the engine chose is under 4.5:1', () => {
  for (let seed = 1; seed <= 1500; seed++) assert.deepEqual(weakPairs(randomDesign(seed)), [], `seed ${seed}`);
  for (const base of baseColors) for (const brand of brandColors) for (const highlight of ['subtle', 'bold']) assert.deepEqual(weakPairs(normalizeDesign({ base: base.id, brand: brand.id, highlight })), [], `${base.id} ${brand.id}`);
});

test('shared tokens: radius always, the rest only when they differ from tokens.css', () => {
  assert.deepEqual(Object.keys(resolveTheme(defaultDesign).shared), ['radius']);
  assert.equal(resolveTheme({ radius: 0 }).shared.radius, '0');
  assert.equal(resolveTheme({ radius: 1.1 }).shared.radius, '1.1rem');
  const { shared } = resolveTheme({ font: 'inter', heading: 'playfair-display', mono: { name: 'Fira Code', source: 'fontsource' }, shadow: 'none', spacing: 'compact' });
  assert.equal(shared['font-sans'], fontStack('inter'));
  assert.equal(shared['font-heading'], fontStack('playfair-display'));
  assert.match(shared['font-mono'], /^'Fira Code', ui-monospace/);
  assert.equal(shared['shadow-md'], 'none');
  assert.equal(Object.keys(shared).filter((key) => key.startsWith('spacing-')).length, 15);
  assert.equal(darkTokens.radius, undefined);
});

test('spacing scales land on whole or half pixels', () => {
  for (const { id } of spacings) {
    for (const [name, value] of Object.entries(resolveTheme({ spacing: id }).shared)) {
      if (!name.startsWith('spacing-')) continue;
      const px = parseFloat(value) * 16;
      assert.equal(px * 2, Math.round(px * 2), `${id} ${name} ${value}`);
    }
  }
  const compact = resolveTheme({ spacing: 'compact' }).shared;
  const roomy = resolveTheme({ spacing: 'roomy' }).shared;
  assert.ok(parseFloat(compact['spacing-4']) < 1 && parseFloat(roomy['spacing-4']) > 1);
  assert.equal(toHex('oklch(1 0 0)'), '#ffffff');
});
