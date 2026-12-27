import type { ThemeDesign } from './engine.js';

export type RowId = 'gray' | 'brand' | 'chart' | 'heading' | 'font' | 'mono' | 'radius' | 'shadow' | 'spacing' | 'highlight';

/** Rows a lock can hold. Spacing and the menu highlight are left out of shuffling: they change the feel of the layout, not the look. */
export const shuffled: readonly RowId[] = ['gray', 'brand', 'chart', 'heading', 'font', 'mono', 'radius', 'shadow'];

/** A gray and a brand color that belong together. */
const palettes: readonly (readonly [string, string])[] = [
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
];

interface Type {
  font: ThemeDesign['font'];
  heading?: ThemeDesign['heading'];
  mono?: ThemeDesign['mono'];
  /** Round letters want round corners. */
  round?: boolean;
}

/** Fonts that work together: a text face, sometimes a serif for headings, sometimes a matching mono. */
const types: readonly Type[] = [
  { font: 'inter' },
  { font: 'geist', mono: 'geist-mono' },
  { font: 'dm-sans', heading: 'instrument-serif' },
  { font: 'manrope' },
  { font: 'ibm-plex-sans' },
  { font: 'figtree', round: true },
  { font: 'public-sans' },
  { font: 'space-grotesk', mono: 'jetbrains-mono' },
  { font: 'nunito-sans', heading: 'lora', round: true },
  { font: 'source-sans-3', heading: 'merriweather' },
  { font: 'outfit', round: true },
  { font: 'raleway' },
  { font: 'inter', heading: 'playfair-display' },
  { font: 'instrument-sans', heading: 'instrument-serif' },
  { font: 'noto-sans', heading: 'noto-serif' },
  { font: 'roboto', heading: 'roboto-slab' },
  { font: 'montserrat' },
  { font: 'oxanium', mono: 'jetbrains-mono' },
  { font: 'dm-sans', heading: 'eb-garamond' },
];

const sharp = [0, 0.25, 0.3, 0.45];
const medium = [0.5, 0.625, 0.75];
const round = [0.875, 1, 1.25];

type Random = () => number;
const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)] as T;

/**
 * A new design from the rows that are not locked. The rows that are locked keep what
 * they have, and the others are chosen from pairs that go together.
 */
export function shuffleDesign(current: ThemeDesign, locks: ReadonlySet<RowId>, random: Random = Math.random): ThemeDesign {
  const next: ThemeDesign = { ...current, colors: current.colors };

  const grays = typeof current.base === 'string' ? current.base : null;
  const fitting = palettes.filter(([gray]) => !locks.has('gray') || gray === grays);
  const [gray, brand] = pick(fitting.length ? fitting : palettes, random);
  if (!locks.has('gray')) next.base = gray as ThemeDesign['base'];
  if (!locks.has('brand')) next.brand = brand as ThemeDesign['brand'];
  if (!locks.has('chart')) next.chart = random() < 0.5 ? 'brand' : 'default';

  const type = pick(types, random);
  if (!locks.has('font')) next.font = type.font;
  if (!locks.has('heading')) next.heading = type.heading ?? 'body';
  if (!locks.has('mono')) next.mono = type.mono ?? (random() < 0.7 ? 'default-mono' : 'jetbrains-mono');
  if (!locks.has('radius')) {
    const serif = Boolean(type.heading) && !type.round;
    next.radius = pick(type.round ? round : serif ? [...sharp, ...medium] : [...medium, ...medium, ...round, ...sharp], random);
  }
  if (!locks.has('shadow')) next.shadow = random() < 0.7 ? 'default' : pick(['none', 'soft', 'strong'] as const, random);
  return next;
}
