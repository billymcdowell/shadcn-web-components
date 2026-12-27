import { contrast, parseColor, readableOn } from './engine.js';

export interface Reading {
  ratio: number;
  /** Whether it reaches 4.5:1, the least for body text. */
  passes: boolean;
  /** `4.6:1, good for body text` */
  words: string;
}

export function readContrast(text: string, surface: string, under = '#ffffff'): Reading {
  const ratio = contrast(text, surface, under);
  const shown = `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`;
  if (ratio >= 7) return { ratio, passes: true, words: `${shown}, easy to read` };
  if (ratio >= 4.5) return { ratio, passes: true, words: `${shown}, good for body text` };
  if (ratio >= 3) return { ratio, passes: false, words: `${shown}, only for large text and icons` };
  return { ratio, passes: false, words: `${shown}, too low to read` };
}

/** What text on a color of yours would look like, said in a sentence. */
export function textOnWords(color: string): string {
  const text = readableOn(color);
  const light = (parseColor(text)?.l ?? 1) > 0.5;
  return `Text on it is ${light ? 'white' : 'black'}: ${readContrast(text, color).words}.`;
}

/** Why a token reads badly against its partner, or an empty string. */
export function warn(text: string, surface: string, under?: string): string {
  const { ratio, passes, words } = readContrast(text, surface, under);
  if (passes) return '';
  return ratio < 3 ? `Hard to read against its partner (${words}). Aim for 4.5:1.` : `Weak against its partner (${words}). Aim for 4.5:1.`;
}
