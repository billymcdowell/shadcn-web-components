// Seeded random designs for the engine's tests, so a failure can be repeated.
import { baseColors, brandColors, fonts, normalizeDesign, tokenNames } from '../../cli/lib/theme/index.mjs';

export function random(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(next() * n);
  const pick = (list) => list[int(list.length)];
  return { next, int, pick };
}

export function randomColor(r) {
  const hex = () => `#${r.int(0x1000000).toString(16).padStart(6, '0')}`;
  switch (r.int(5)) {
    case 0:
      return hex();
    case 1:
      return hex() + r.int(256).toString(16).padStart(2, '0');
    case 2:
      return `oklch(${r.next().toFixed(3)} ${(r.next() * 0.4).toFixed(3)} ${(r.next() * 360).toFixed(1)})`;
    case 3:
      return `oklch(${r.next().toFixed(3)} ${(r.next() * 0.4).toFixed(3)} ${(r.next() * 360).toFixed(1)} / ${(r.next() * 100).toFixed(1)}%)`;
    default:
      return `hsl(${r.int(360)} ${r.int(101)}% ${r.int(101)}%)`;
  }
}

const names = ['Space Mono', 'Fira Code', 'Źródło Sans', 'Anek Latin', 'Zen Kaku Gothic New'];

// A slot gets a font of its own kind, as the designer offers them.
function randomFont(r, kind = 'sans') {
  if (r.int(4) === 0) return { name: r.pick(names), source: r.pick(['fontsource-variable', 'fontsource', 'own']) };
  return r.pick(fonts.filter((font) => (kind === 'mono') === (font.kind === 'mono'))).id;
}

function randomColors(r) {
  const set = {};
  const count = r.int(4) === 0 ? r.int(tokenNames.length + 1) : r.int(3);
  for (let i = 0; i < count; i++) set[r.pick(tokenNames)] = randomColor(r);
  return set;
}

/** A tidy design with every field varied. */
export function randomDesign(seed) {
  const r = random(seed);
  const maybe = (value, other) => (r.int(3) === 0 ? value : other);
  return normalizeDesign({
    base: maybe({ tint: randomColor(r) }, r.pick(baseColors).id),
    brand: r.pick([() => 'base', () => r.pick(brandColors).id, () => ({ light: randomColor(r) }), () => ({ light: randomColor(r), dark: randomColor(r) })])(),
    chart: r.pick([() => 'default', () => 'brand', () => 'base', () => r.pick(brandColors).id, () => ({ color: randomColor(r) })])(),
    font: randomFont(r),
    heading: maybe('body', randomFont(r)),
    mono: randomFont(r, 'mono'),
    radius: r.int(61) * 0.025,
    shadow: r.pick(['default', 'none', 'soft', 'strong']),
    spacing: r.pick(['default', 'compact', 'roomy']),
    highlight: r.pick(['subtle', 'bold']),
    colors: { light: randomColors(r), dark: randomColors(r) },
  });
}
