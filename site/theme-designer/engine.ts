/**
 * The theme engine, typed for the page. The engine is plain JavaScript with JSDoc
 * types so the command can use it too; this file is the only place the page names it.
 */
export type { CustomFont } from '../../cli/lib/theme/fonts.mjs';
export type { ThemeDesign } from '../../cli/lib/theme/design.mjs';
export type { TokenName } from '../../cli/lib/theme/tokens.mjs';
import type { CustomFont } from '../../cli/lib/theme/fonts.mjs';

export {
  baseColors,
  brandColors,
  colorTokens,
  contrast,
  decodeDesign,
  defaultDesign,
  encodeDesign,
  fontCssUrl,
  fontCssUrls,
  fontFamily,
  fontImports,
  fontManifestUrl,
  fontPackage,
  fontStack,
  fonts,
  normalizeColor,
  normalizeDesign,
  oklch,
  parseColor,
  parseThemeCss,
  radii,
  readableOn,
  resolveTheme,
  shadcnExtras,
  shadows,
  spacings,
  themeCss,
  ThemeCodeError,
  ThemeCssError,
  toHex,
  toOklch,
  weightedPackage,
  weightsInManifest,
} from '../../cli/lib/theme/index.mjs';

export type FontChoice = string | CustomFont;
