// Reads `src/styles/tokens.css`, so that tests compare the engine with the file itself.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of the block that opens with this exact selector list. */
function block(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().replace(/\s+/g, ' ')]));
}

export const rootTokens = block(':root');
export const lightTokens = block(":root,\n.light,\n[data-theme='light']");
export const darkTokens = block(".dark,\n[data-theme='dark']");
