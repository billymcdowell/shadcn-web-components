/**
 * What the `theme` command says. Colors only on a terminal and never with NO_COLOR;
 * symbols fall back to ASCII where the terminal may not show UTF-8.
 */

export const siteUrl = 'https://billymcdowell.github.io/shadcn-web-components/';

/** The page that opens the designer, with a design when there is a code. */
export const designerUrl = (code) => `${siteUrl}theme/${code ? `?code=${code}` : ''}`;

const wraps = { bold: [1, 22], dim: [2, 22], red: [31, 39], green: [32, 39], yellow: [33, 39], cyan: [36, 39] };

/**
 * @param {{ env: Record<string, string | undefined>, isTTY: boolean, platform?: string, write: (text: string) => void, writeError: (text: string) => void }} io
 */
export function createUi({ env, isTTY, platform = process.platform, write, writeError }) {
  const color = isTTY && !('NO_COLOR' in env && env.NO_COLOR !== undefined) && env.TERM !== 'dumb';
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG || '';
  const unicode = /utf-?8/i.test(locale) || (platform === 'win32' && Boolean(env.WT_SESSION || env.TERM_PROGRAM));
  const paint = (name, text) => (color ? `\u001B[${wraps[name][0]}m${text}\u001B[${wraps[name][1]}m` : text);
  const symbols = unicode ? { ok: '✓', warn: '!', fail: '✗', arrow: '→', dot: '·' } : { ok: '+', warn: '!', fail: 'x', arrow: '->', dot: '-' };
  return {
    color,
    symbols,
    bold: (text) => paint('bold', text),
    dim: (text) => paint('dim', text),
    line: (text = '') => write(`${text}\n`),
    ok: (text) => write(`${paint('green', symbols.ok)} ${text}\n`),
    warn: (text) => write(`${paint('yellow', symbols.warn)} ${text}\n`),
    fail: (text) => writeError(`${paint('red', symbols.fail)} ${text}\n`),
    link: (text) => paint('cyan', text),
    heading: (text) => write(`${paint('bold', text)}\n`),
  };
}
