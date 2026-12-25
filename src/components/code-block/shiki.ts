/**
 * Every import of Shiki, each written out so that a bundler can find it and make
 * a file of it, which is downloaded only when it is used.
 *
 * The `@ts-ignore` lines are there because the types are also checked where this
 * optional package is not installed.
 */

/** Imports one Shiki grammar or theme, such as `() => import('shiki/langs/rust.mjs')`. */
export type ShikiLoader = () => Promise<unknown>;

/** What is used of `shiki/core`. */
export interface ShikiCoreModule {
  createHighlighterCore(options: { themes: unknown[]; langs: unknown[]; engine: unknown }): Promise<unknown>;
}

/** What is used of `shiki/engine/javascript`. */
export interface ShikiEngineModule {
  createJavaScriptRegexEngine(options: { forgiving: boolean }): unknown;
}

// @ts-ignore
export const importCore = (): Promise<ShikiCoreModule> => import('shiki/core');

// @ts-ignore
export const importEngine = (): Promise<ShikiEngineModule> => import('shiki/engine/javascript');

/** The languages the default highlighter knows. Each is downloaded when first used. */
export const shikiLanguages: Record<string, ShikiLoader> = {
  // @ts-ignore
  bash: () => import('shiki/langs/shellscript.mjs'),
  // @ts-ignore
  css: () => import('shiki/langs/css.mjs'),
  // @ts-ignore
  diff: () => import('shiki/langs/diff.mjs'),
  // @ts-ignore
  html: () => import('shiki/langs/html.mjs'),
  // @ts-ignore
  javascript: () => import('shiki/langs/javascript.mjs'),
  // @ts-ignore
  json: () => import('shiki/langs/json.mjs'),
  // @ts-ignore
  jsx: () => import('shiki/langs/jsx.mjs'),
  // @ts-ignore
  markdown: () => import('shiki/langs/markdown.mjs'),
  // @ts-ignore
  python: () => import('shiki/langs/python.mjs'),
  // @ts-ignore
  sql: () => import('shiki/langs/sql.mjs'),
  // @ts-ignore
  tsx: () => import('shiki/langs/tsx.mjs'),
  // @ts-ignore
  typescript: () => import('shiki/langs/typescript.mjs'),
  // @ts-ignore
  yaml: () => import('shiki/langs/yaml.mjs'),
};

// Upstream uses `github-light` and `github-dark`, some of whose colours are
// under 4.5:1. These two keep all of theirs above it.
export const shikiThemes: { light: ShikiLoader; dark: ShikiLoader } = {
  // @ts-ignore
  light: () => import('shiki/themes/github-light-default.mjs'),
  // @ts-ignore
  dark: () => import('shiki/themes/github-dark-default.mjs'),
};
