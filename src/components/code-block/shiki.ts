/**
 * Every import of Shiki, each written out so that a bundler can find it and make
 * a file of it, which is downloaded only when it is used.
 *
 * The `@ts-ignore` lines are there because the types are also checked where this
 * optional package is not installed. Each import has its own `try` because that is
 * how webpack and esbuild know that it may be missing: without it, an app that
 * only imports the library would fail to build until it installed Shiki.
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

const missing = (error: unknown): never => {
  throw error;
};

// @ts-ignore
export const importCore = async (): Promise<ShikiCoreModule> => { try { return await import('shiki/core'); } catch (error) { return missing(error); } };

// @ts-ignore
export const importEngine = async (): Promise<ShikiEngineModule> => { try { return await import('shiki/engine/javascript'); } catch (error) { return missing(error); } };

/** The languages the default highlighter knows. Each is downloaded when first used. */
export const shikiLanguages: Record<string, ShikiLoader> = {
  // @ts-ignore
  bash: async () => { try { return await import('shiki/langs/shellscript.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  css: async () => { try { return await import('shiki/langs/css.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  diff: async () => { try { return await import('shiki/langs/diff.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  html: async () => { try { return await import('shiki/langs/html.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  javascript: async () => { try { return await import('shiki/langs/javascript.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  json: async () => { try { return await import('shiki/langs/json.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  jsx: async () => { try { return await import('shiki/langs/jsx.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  markdown: async () => { try { return await import('shiki/langs/markdown.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  python: async () => { try { return await import('shiki/langs/python.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  sql: async () => { try { return await import('shiki/langs/sql.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  tsx: async () => { try { return await import('shiki/langs/tsx.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  typescript: async () => { try { return await import('shiki/langs/typescript.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  yaml: async () => { try { return await import('shiki/langs/yaml.mjs'); } catch (error) { return missing(error); } },
};

// Upstream uses `github-light` and `github-dark`, some of whose colours are
// under 4.5:1. These two keep all of theirs above it.
export const shikiThemes: { light: ShikiLoader; dark: ShikiLoader } = {
  // @ts-ignore
  light: async () => { try { return await import('shiki/themes/github-light-default.mjs'); } catch (error) { return missing(error); } },
  // @ts-ignore
  dark: async () => { try { return await import('shiki/themes/github-dark-default.mjs'); } catch (error) { return missing(error); } },
};
