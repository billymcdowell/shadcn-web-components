/**
 * Checks a URL that did not come from the page's author, such as a source a model
 * names. `javascript:` in an `href` would run as the page when it is clicked.
 */
const allowed = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/** The URL as it was given, or `undefined` if a link to it could run a script or is not a URL. */
export function safeUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    // The browser's own parser: it drops the tabs and newlines that can hide a scheme.
    const { protocol } = new URL(url, document.baseURI);
    // A relative URL has the page's own scheme, which may be another one in an app, such as `tauri:`.
    return allowed.has(protocol) || protocol === location.protocol ? url : undefined;
  } catch {
    return undefined;
  }
}
