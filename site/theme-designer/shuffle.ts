import type { ThemeDesign } from './engine.js';

export type RowId = 'gray' | 'brand' | 'chart' | 'heading' | 'font' | 'mono' | 'radius' | 'shadow' | 'spacing' | 'highlight';

/** Rows a lock can hold. Spacing and the menu highlight are left out of shuffling: they change the feel of the layout, not the look. */
export const shuffled: readonly RowId[] = ['gray', 'brand', 'chart', 'heading', 'font', 'mono', 'radius', 'shadow'];

type Gray = ThemeDesign['base'];
type Brand = ThemeDesign['brand'];

/** A gray and a brand color that belong together. */
const palettes: readonly (readonly [Gray, Brand])[] = [
  ['neutral', 'blue'],
  ['neutral', 'emerald'],
  ['neutral', 'rose'],
  ['zinc', 'indigo'],
  ['zinc', 'violet'],
  ['zinc', 'orange'],
  ['stone', 'orange'],
  ['stone', 'amber'],
  ['stone', 'green'],
  ['mauve', 'purple'],
  ['mauve', 'fuchsia'],
  ['mauve', 'pink'],
  ['olive', 'green'],
  ['olive', 'lime'],
  ['olive', 'yellow'],
  ['mist', 'teal'],
  ['mist', 'sky'],
  ['mist', 'cyan'],
  ['taupe', 'rose'],
  ['taupe', 'red'],
  ['taupe', 'orange'],
  // Grays with a tint of their own, and brand colors that are not in the list: these make the designs look less alike.
  [{ tint: '#5b6fa8' }, { light: '#2f5bea' }],
  [{ tint: '#8a6a4f' }, { light: '#b4471f' }],
  [{ tint: '#5a7d6c' }, { light: '#1f8a5b' }],
  [{ tint: '#7a5f94' }, { light: '#7c3aed' }],
  [{ tint: '#4f7f8f' }, { light: '#0e8aa8' }],
  [{ tint: '#94705f' }, { light: '#d9467a' }],
  [{ tint: '#6f7480' }, { light: '#e5a00d' }],
];

interface Type {
  font: ThemeDesign['font'];
  heading?: ThemeDesign['heading'];
  mono?: ThemeDesign['mono'];
  /** Round letters want round corners. */
  round?: boolean;
}

/** Fonts that work together: a text face, often a serif for headings, sometimes a matching mono. */
const types: readonly Type[] = [
  { font: 'inter' },
  { font: 'geist', mono: 'geist-mono' },
  { font: 'dm-sans', heading: 'instrument-serif' },
  { font: 'manrope' },
  { font: 'ibm-plex-sans' },
  { font: 'figtree', round: true },
  { font: 'public-sans', heading: 'lora' },
  { font: 'space-grotesk', mono: 'jetbrains-mono' },
  { font: 'nunito-sans', heading: 'lora', round: true },
  { font: 'source-sans-3', heading: 'merriweather' },
  { font: 'outfit', round: true },
  { font: 'raleway', heading: 'playfair-display' },
  { font: 'inter', heading: 'playfair-display' },
  { font: 'instrument-sans', heading: 'instrument-serif' },
  { font: 'noto-sans', heading: 'noto-serif' },
  { font: 'roboto', heading: 'roboto-slab' },
  { font: 'montserrat' },
  { font: 'oxanium', mono: 'jetbrains-mono' },
  { font: 'dm-sans', heading: 'eb-garamond' },
  { font: 'manrope', heading: 'eb-garamond' },
  { font: 'figtree', heading: 'instrument-serif' },
  { font: 'ibm-plex-sans', heading: 'merriweather', mono: 'jetbrains-mono' },
];

/** Radius in three kinds, so a shuffle swings between square, soft and round instead of settling in the middle. */
const sharp = [0, 0, 0.125, 0.25, 0.35];
const medium = [0.5, 0.625, 0.75];
const round = [1, 1.25, 1.5];

type Random = () => number;
const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)] as T;

/**
 * A new design from the rows that are not locked. The rows that are locked keep what
 * they have, and the others are chosen from pairs that go together.
 */
export function shuffleDesign(current: ThemeDesign, locks: ReadonlySet<RowId>, random: Random = Math.random): ThemeDesign {
  const next: ThemeDesign = { ...current, colors: current.colors };

  const fitting = palettes.filter(([gray]) => !locks.has('gray') || (typeof gray === 'string' && gray === current.base));
  const [gray, brand] = pick(fitting.length ? fitting : palettes, random);
  if (!locks.has('gray')) next.base = gray;
  if (!locks.has('brand')) next.brand = brand;
  if (!locks.has('chart')) next.chart = random() < 0.8 ? 'brand' : 'default';

  const type = pick(types, random);
  if (!locks.has('font')) next.font = type.font;
  if (!locks.has('heading')) next.heading = type.heading ?? 'body';
  if (!locks.has('mono')) next.mono = type.mono ?? (random() < 0.7 ? 'default-mono' : 'jetbrains-mono');
  if (!locks.has('radius')) {
    const serif = Boolean(type.heading) && !type.round;
    // One kind first, then a value in it, so each kind is as likely as the others.
    const kinds = type.round ? [round, medium] : serif ? [sharp, medium, sharp] : [sharp, medium, round];
    next.radius = pick(pick(kinds, random), random);
  }
  if (!locks.has('shadow')) next.shadow = random() < 0.7 ? 'default' : pick(['none', 'soft', 'strong'] as const, random);
  return next;
}
