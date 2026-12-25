/** `locale`, or `undefined`, the browser's own, for a tag such as `en_US` that `Intl` would throw on. */
export function knownLocale(locale: string | undefined): string | undefined {
  if (!locale) return undefined;
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch {
    return undefined;
  }
}
