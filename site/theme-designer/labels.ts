import { baseColors, brandColors, fonts, shadows, spacings, toHex, type FontChoice, type ThemeDesign } from './engine.js';

export function fontTitle(font: FontChoice): string {
  if (typeof font !== 'string') return font.name;
  return fonts.find((entry) => entry.id === font)?.title ?? font;
}

export function fontLabel(font: FontChoice, slot: 'sans' | 'mono' | 'heading' = 'sans'): string {
  if (font === 'body') return 'Same as body';
  if (font === 'default' || font === 'default-mono') return slot === 'mono' ? 'Library default (Geist Mono)' : 'Library default (Geist)';
  return fontTitle(font);
}

const colorWord = (color: string): string => {
  try {
    return toHex(color);
  } catch {
    return color;
  }
};

export const grayTitle = (base: ThemeDesign['base']): string =>
  typeof base === 'object' ? `Your tint ${colorWord(base.tint)}` : (baseColors.find((entry) => entry.id === base)?.title ?? base);

export const brandTitle = (brand: ThemeDesign['brand']): string => {
  if (typeof brand === 'object') return `Your own ${colorWord(brand.light)}`;
  return brand === 'base' ? 'Same as gray' : (brandColors.find((entry) => entry.id === brand)?.title ?? brand);
};

export const chartTitle = (chart: ThemeDesign['chart']): string => {
  if (typeof chart === 'object') return `Your own ${colorWord(chart.color)}`;
  if (chart === 'default') return 'Library default';
  if (chart === 'brand') return 'Match brand';
  if (chart === 'base') return 'Match gray';
  return brandColors.find((entry) => entry.id === chart)?.title ?? chart;
};

export const radiusTitle = (radius: number): string => `${radius === 0 ? '0' : radius}rem`;
export const shadowTitle = (id: string): string => shadows.find((entry) => entry.id === id)?.title ?? id;
export const spacingTitle = (id: string): string => spacings.find((entry) => entry.id === id)?.title ?? id;
export const highlightTitle = (id: string): string => (id === 'bold' ? 'Bold' : 'Subtle');

export interface Line {
  label: string;
  value: string;
}

/** The design in a few plain lines. */
export function designLines(design: ThemeDesign): Line[] {
  const lines: Line[] = [
    { label: 'Gray', value: grayTitle(design.base) },
    { label: 'Brand color', value: brandTitle(design.brand) },
    { label: 'Chart colors', value: chartTitle(design.chart) },
    { label: 'Body font', value: fontLabel(design.font) },
    { label: 'Heading font', value: fontLabel(design.heading, 'heading') },
    { label: 'Mono font', value: fontLabel(design.mono, 'mono') },
    { label: 'Radius', value: radiusTitle(design.radius) },
  ];
  if (design.shadow !== 'default') lines.push({ label: 'Shadow', value: shadowTitle(design.shadow) });
  if (design.spacing !== 'default') lines.push({ label: 'Spacing', value: spacingTitle(design.spacing) });
  if (design.highlight !== 'subtle') lines.push({ label: 'Menu highlight', value: highlightTitle(design.highlight) });
  const light = Object.keys(design.colors.light).length;
  const dark = Object.keys(design.colors.dark).length;
  if (light + dark) lines.push({ label: 'Colors set by hand', value: `${light} in light, ${dark} in dark` });
  return lines;
}
