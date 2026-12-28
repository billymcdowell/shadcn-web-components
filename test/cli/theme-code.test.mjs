import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeDesign, defaultDesign, encodeDesign, normalizeDesign, shadcnExtras, ThemeCodeError } from '../../cli/lib/theme/index.mjs';
import { random, randomDesign } from './theme-random.mjs';

test('a thousand and more random designs survive encode and decode', () => {
  for (let seed = 1; seed <= 3000; seed++) {
    const design = randomDesign(seed);
    const code = encodeDesign(design);
    assert.match(code, /^w1[0-9A-Za-z]+$/, `seed ${seed}`);
    assert.deepEqual(decodeDesign(code), design, `seed ${seed} ${code}`);
  }
});

test('a design is tidied before it is encoded, so odd input still round trips', () => {
  const odd = { brand: { light: 'rgb(0, 87, 255)' }, radius: 0.33, font: { name: "Bad';}name", source: 'fontsource' }, nope: 1 };
  assert.deepEqual(decodeDesign(encodeDesign(odd)), normalizeDesign(odd));
});

test('sizes: a default is short, a preset pick stays small, every color by hand stays under 500', () => {
  assert.ok(encodeDesign(defaultDesign).length <= 8, encodeDesign(defaultDesign));
  const pick = { ...defaultDesign, base: 'zinc', brand: 'blue', chart: 'brand', font: 'inter', heading: 'playfair-display', radius: 0.5, shadow: 'soft' };
  assert.ok(encodeDesign(pick).length <= 16, encodeDesign(pick));
  const hex = (n) => `#${((n * 2654435761) >>> 8).toString(16).padStart(6, '0').slice(-6)}`;
  const names = Object.keys(decodeDesign(encodeDesign(defaultDesign)).colors.light);
  assert.equal(names.length, 0);
  const all = {};
  for (const [i, name] of ['background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground', 'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent', 'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring'].entries()) {
    all[name] = i % 2 ? hex(i + 7) : `oklch(0.${(i * 17) % 100} 0.1${i % 10} ${i * 11}.5 / 40%)`;
  }
  const worst = encodeDesign({ ...defaultDesign, colors: { light: all, dark: all } });
  assert.ok(worst.length < 500, `${worst.length}`);
  assert.deepEqual(decodeDesign(worst).colors.dark, normalizeDesign({ colors: { dark: all } }).colors.dark);
});

test('a changed or a missing character is caught, all but one in a thousand at most', () => {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const r = random(99);
  let tried = 0;
  let missed = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const design = randomDesign(seed);
    const code = encodeDesign(design);
    const spot = 2 + r.int(code.length - 2);
    const other = alphabet[(alphabet.indexOf(code[spot]) + 1 + r.int(61)) % 62];
    const variants = [code.slice(0, spot) + other + code.slice(spot + 1), code.slice(0, spot) + code.slice(spot + 1), code.slice(0, -1)];
    for (const variant of variants) {
      tried++;
      try {
        decodeDesign(variant);
        missed++;
      } catch (error) {
        assert.ok(error instanceof ThemeCodeError);
      }
    }
  }
  assert.ok(missed / tried <= 0.001, `${missed} of ${tried} slipped through`);
});

test('what is not a code, and what is from a newer version, gets words for people', () => {
  assert.throws(() => decodeDesign('hello there'), /not a theme code/);
  assert.throws(() => decodeDesign(''), ThemeCodeError);
  assert.throws(() => decodeDesign('w2abcdef'), /newer version\. Run it with @latest/);
  assert.throws(() => decodeDesign('w1'), /cut short or has a typo/);
  assert.throws(() => decodeDesign('w1!!!!'), ThemeCodeError);
});

const golden = [
  ['default', defaultDesign],
  ['blue on zinc', { base: 'zinc', brand: 'blue', chart: 'brand' }],
  ['rounded, soft, roomy', { base: 'stone', brand: 'rose', radius: 1, shadow: 'soft', spacing: 'roomy', highlight: 'bold' }],
  ['square and compact', { radius: 0, spacing: 'compact', shadow: 'none' }],
  ['serif heading and mono', { font: 'inter', heading: 'playfair-display', mono: 'jetbrains-mono' }],
  ['own brand yellow', { brand: { light: '#ffeb3b' } }],
  ['own brand with dark, own chart', { brand: { light: '#0057ff', dark: 'oklch(0.7 0.15 255)' }, chart: { color: '#ff5a5f' } }],
  ['tinted gray and own font', { base: { tint: '#0057ff' }, font: { name: 'Space Mono', source: 'fontsource' } }],
  ['colors by hand', { colors: { light: { ring: '#ff0000', border: 'oklch(0.9 0.01 250 / 50%)' }, dark: { background: '#0a0a0a' } } }],
];
const codes = {
  default: 'w18jcki',
  'blue on zinc': 'w14CcaYIQ3',
  'rounded, soft, roomy': 'w11jAuNTBw3',
  'square and compact': 'w131iPWyW',
  'serif heading and mono': 'w11WeI034hM',
  'own brand yellow': 'w11MIDVLJjXu',
  'own brand with dark, own chart': 'w13JGjR68Rw3UYwprpeso2',
  'tinted gray and own font': 'w14BEGyDZ9IxXh7fqFKUWdhXyHp',
  'colors by hand': 'w122rd6D28SkpUsgJj88hyvR9gQn3823Pd7A',
};

test('golden codes stay the same, and decode to the same designs', () => {
  const found = Object.fromEntries(golden.map(([name, design]) => [name, encodeDesign(design)]));
  assert.deepEqual(found, codes);
  for (const [name, design] of golden) assert.deepEqual(decodeDesign(codes[name]), normalizeDesign(design), name);
});

test('shadcn codes carry gray, theme, charts, fonts, radius and menu accent', () => {
  const design = decodeDesign('b27GcrRo');
  assert.equal(design.base, 'neutral');
  assert.equal(design.brand, 'base');
  assert.equal(design.font, 'inter');
  assert.equal(design.heading, 'body');
  assert.deepEqual(shadcnExtras('b27GcrRo'), ['style: rhea', 'icon library: lucide', 'menu color: default']);
  assert.deepEqual(shadcnExtras(encodeDesign(defaultDesign)), []);
});

test('the code is found in a link, a flag or a whole command', () => {
  const code = encodeDesign({ brand: 'blue' });
  for (const text of [code, `  ${code}\n`, `https://example.com/theme-designer/?theme=${code}`, `npx @billy_mcdowell/shadcn-web-components@latest theme ${code} --dry-run`]) {
    assert.equal(decodeDesign(text).brand, 'blue', text);
  }
  for (const text of ['--preset b27GcrRo', 'npx shadcn@latest init --preset b27GcrRo', 'https://ui.shadcn.com/create?preset=b27GcrRo']) {
    assert.equal(decodeDesign(text).font, 'inter', text);
  }
});

// Made with encodePreset of shadcn's own preset.ts, and checked field by field against its decodePreset.
test('golden shadcn codes decode to what the real decoder reads from them', () => {
  const pick = (code) => {
    const { base, brand, chart, font, heading, radius, highlight } = decodeDesign(code);
    return { base, brand, chart, font, heading, radius, highlight };
  };
  assert.deepEqual(pick('b4rIcSjjqa'), { base: 'zinc', brand: 'blue', chart: 'brand', font: 'geist', heading: 'playfair-display', radius: 0.875, highlight: 'bold' });
  // Style lyra has square corners, whatever the radius field says.
  assert.deepEqual(pick('b2CRUPOLI'), { base: 'taupe', brand: 'amber', chart: 'emerald', font: 'jetbrains-mono', heading: 'body', radius: 0, highlight: 'subtle' });
  assert.deepEqual(pick('b7BFgTmuP'), { base: 'mist', brand: 'base', chart: 'base', font: 'lora', heading: 'body', radius: 0.45, highlight: 'subtle' });
  assert.deepEqual(shadcnExtras('b2CRUPOLI'), ['style: lyra', 'icon library: tabler', 'menu color: default']);
});

test('a version a code takes its charts from the gray, as it did then', () => {
  const code = `a${'b4rIcSjjqa'.slice(1, 8)}`;
  assert.equal(decodeDesign(code).heading, 'body');
  assert.equal(decodeDesign('a0').chart, 'blue');
});
