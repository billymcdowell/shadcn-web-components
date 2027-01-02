import { fontCssUrl, fontCssUrls, fontFamily, fontImports, fontManifestUrl, normalizeDesign, weightedPackage, weightsInManifest, type FontChoice } from './engine.js';

const sheets = new Map<string, Promise<void>>();
const ready = new Set<string>();
const own = new Set<string>();
const loading = new Map<string, Promise<void>>();

/** Fires `ready` when a font that was asked for has arrived. */
export const fontEvents = new EventTarget();

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** True when nothing has to load for this font to show: a system font, the library's own, or one dropped in. */
export function isFontReady(font: FontChoice): boolean {
  if (font === 'body') return true;
  const url = fontCssUrl(font);
  if (!url) return true;
  return ready.has(url);
}

function addSheet(url: string): Promise<void> {
  let sheet = sheets.get(url);
  if (!sheet) {
    sheet = new Promise<void>((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.addEventListener('load', () => resolve());
      link.addEventListener('error', () => resolve());
      document.head.append(link);
    });
    sheets.set(url, sheet);
  }
  return sheet;
}

/** The extra weights of each font package that has a file for each, as far as they are known. */
const weights = new Map<string, number[]>();

async function findWeights(font: FontChoice): Promise<number[]> {
  const name = weightedPackage(font);
  if (!name) return [];
  if (!weights.has(name)) {
    try {
      const response = await fetch(fontManifestUrl(name));
      if (response.ok) weights.set(name, weightsInManifest(await response.json()));
    } catch {
      // Offline: the regular weight is all there is to try.
    }
  }
  return weights.get(name) ?? [];
}

/** What the theme file imports for a font. All its weights are in it once the font has loaded here. */
export const importsOf = (font: FontChoice): string[] => fontImports(font, weights.get(weightedPackage(font) ?? ''));

/**
 * Loads a font from jsDelivr, once, and says when it can be drawn. It gives up waiting after
 * `timeout` so a slow network never holds the page: the font then shows whenever it arrives.
 */
export async function loadFont(font: FontChoice, timeout = 2500): Promise<void> {
  if (font === 'body') return;
  const url = fontCssUrl(font);
  if (!url || ready.has(url)) return;
  const family = fontFamily(font);
  let done = loading.get(url);
  if (!done) {
    done = findWeights(font)
      .then(async (extra) => {
        await Promise.all(fontCssUrls(font, extra).map(addSheet));
        await Promise.all([400, ...extra].map((weight) => document.fonts.load(`${weight} 1em "${family}"`, 'Aa')));
      })
      .then(() => {
        ready.add(url);
        fontEvents.dispatchEvent(new Event('ready'));
      });
    loading.set(url, done);
  }
  await Promise.race([done, wait(timeout)]);
}

/** A font of your own that was dropped in as a file: it is added for this page only and goes nowhere. */
export async function addFontFile(name: string, file: File): Promise<void> {
  const face = new FontFace(name, await file.arrayBuffer());
  await face.load();
  document.fonts.add(face);
  own.add(name);
}

export const hasFontFile = (name: string): boolean => own.has(name);

export type FontLookup =
  | { found: true; font: FontChoice }
  | { found: false; offline: boolean };

/** Whether Fontsource has a font of this name, as a variable font first, then as a plain one. */
export async function lookupFont(name: string): Promise<FontLookup> {
  const clean = name.trim();
  if (!clean) return { found: false, offline: false };
  let offline = false;
  for (const source of ['fontsource-variable', 'fontsource'] as const) {
    const font = normalizeDesign({ font: { name: clean, source } }).font;
    const url = fontCssUrl(font);
    if (!url) continue;
    try {
      const response = await fetch(url, { method: 'GET' });
      if (response.ok) return { found: true, font };
    } catch {
      offline = true;
    }
  }
  return { found: false, offline };
}
