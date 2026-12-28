/**
 * Where the code lives in the address. Storybook keeps story arguments in `args=name:value;…`,
 * so `args=theme:<code>` works in its frame and on its own page (`iframe.html?id=…`).
 */
const argsKey = 'args';

/** Splits `a:1;b:2` into pairs. */
function readArgs(value: string | null): [string, string][] {
  return (value ?? '')
    .split(';')
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf(':');
      return (at < 0 ? [pair, ''] : [pair.slice(0, at), pair.slice(at + 1)]) as [string, string];
    });
}

export function codeInAddress(search = location.search): string | null {
  const found = readArgs(new URLSearchParams(search).get(argsKey)).find(([key]) => key === 'theme');
  return found ? found[1] : null;
}

/** The address with the code set. Everything else in it stays. */
export function addressWith(code: string, href = location.href): string {
  const url = new URL(href);
  const rest = readArgs(url.searchParams.get(argsKey)).filter(([key]) => key !== 'theme');
  url.searchParams.set(argsKey, [...rest, ['theme', code]].map(([key, value]) => `${key}:${value}`).join(';'));
  // `;` and `:` are fine in a query, and Storybook's own links leave them as they are.
  return url.pathname + url.search.replace(/%3A/gi, ':').replace(/%3B/gi, ';') + url.hash;
}

/** Changes closer together than this share one step of the browser's history. */
const burst = 400;
let lastPush = 0;

/**
 * Puts the code in the address. A step of its own in the history, unless `replace`, or unless it comes
 * right after another (a drag, a mashed Shuffle): that would flood Back, and Safari refuses more than
 * 100 steps in 30 seconds. Undo and redo are the design's own history.
 */
export function writeAddress(code: string, replace = false): void {
  const target = addressWith(code);
  if (target === location.pathname + location.search + location.hash) return;
  const now = Date.now();
  const same = replace || now - lastPush < burst;
  lastPush = replace ? lastPush : now;
  try {
    if (same) history.replaceState(history.state, '', target);
    else history.pushState(history.state, '', target);
  } catch {
    // The browser refused: the address keeps its last code, and the design is not affected.
  }
}
