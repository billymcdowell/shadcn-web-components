/**
 * Syntax highlighting for Code Block. The default highlighter is Shiki, an
 * optional peer that is imported only once a code block asks for a language.
 * Another one can take its place with `setCodeHighlighter()`.
 */
import { importCore, importEngine, shikiLanguages, shikiThemes, type ShikiLoader } from './shiki.js';

export { shikiLanguages, type ShikiLoader } from './shiki.js';

/** A run of text in one style. Colours are CSS colours. */
export interface CodeToken {
  content: string;
  /** In a light theme, and in a dark one if `darkColor` is not given. */
  color?: string;
  darkColor?: string;
  background?: string;
  darkBackground?: string;
  fontStyle?: string;
  fontWeight?: string;
  textDecoration?: string;
}

export interface CodeHighlightResult {
  /** The tokens of each line, in order. */
  lines: CodeToken[][];
  /** What the next call needs to carry on where this one stopped, if anything. */
  state?: unknown;
}

export interface CodeHighlighter {
  /** Gets ready for a language. Resolves `false` to leave the code plain. */
  load(language: string): Promise<boolean>;
  /**
   * Highlights whole lines, joined with line breaks. `state` is what the call
   * for the lines before returned. Only called once `load()` resolved `true`.
   */
  highlight(code: string, language: string, state?: unknown): CodeHighlightResult;
}

export interface ShikiHighlighterOptions {
  /** The languages that can be asked for, by name. Replaces `shikiLanguages`. */
  languages?: Record<string, ShikiLoader>;
  /** Other names for them. Added to `ts`, `js`, `sh`, `yml` and the like. */
  aliases?: Record<string, string>;
  themes?: { light: ShikiLoader; dark: ShikiLoader };
}

const defaultAliases: Record<string, string> = {
  js: 'javascript',
  md: 'markdown',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  shellscript: 'bash',
  ts: 'typescript',
  yml: 'yaml',
  zsh: 'bash',
};

// Shiki 3's copies of the two themes have greys that are under 4.5:1 on a
// marked line. These are the ones GitHub uses now.
const colorReplacements = {
  'github-light-default': { '#6e7781': '#59636e' },
  'github-dark-default': { '#6e7681': '#8b949e' },
};

// ANSI dim text comes back as half transparent, which is under 4.5:1. This keeps
// it dimmer than the rest at 70%.
const readable = (color: string | undefined): string | undefined =>
  color?.replace(/^(#[\da-f]{6})[0-9a][\da-f]$/i, '$1b3');

/** A longer line, such as minified code, is left plain rather than freeze the page. */
const longestLine = 5000;

/**
 * Milliseconds for one line, after which the rest of it stays plain. Shiki gives
 * up after 500, which the first line of a language can take on a slow device:
 * its patterns are compiled then.
 */
const longestTime = 5000;

interface ShikiCore {
  loadLanguage(language: unknown): Promise<void>;
  codeToTokens(
    code: string,
    options: Record<string, unknown>,
  ): { tokens: { content: string; htmlStyle?: Record<string, string> }[][] };
  getLastGrammarState(tokens: unknown): unknown;
}

const unwrap = (module: unknown): unknown => (module as { default?: unknown }).default ?? module;
const nameOf = (theme: unknown): string => (theme as { name: string }).name;

let warned = false;

function warn(error: unknown): void {
  if (warned) return;
  warned = true;
  console.warn(
    'shadcn-code-block shows code plain: highlighting needs the shiki package (npm install shiki).',
    error,
  );
}

/**
 * A highlighter made of Shiki, with its JavaScript engine, so there is no WASM
 * to serve. `ansi` is always known: it renders the colours of terminal output.
 */
export function createShikiHighlighter(options: ShikiHighlighterOptions = {}): CodeHighlighter {
  const languages = options.languages ?? shikiLanguages;
  const aliases = { ...defaultAliases, ...options.aliases };
  const themes = options.themes ?? shikiThemes;
  const loaded = new Map<string, Promise<boolean>>();
  let starting: Promise<ShikiCore> | undefined;
  let core: ShikiCore;
  let names: { light: string; dark: string };

  const knows = (name: string): boolean => Object.prototype.hasOwnProperty.call(languages, name);
  const resolve = (language: string): string | undefined => {
    const name = language.toLowerCase();
    if (name === 'ansi' || knows(name)) return name;
    const alias = aliases[name];
    return alias !== undefined && knows(alias) ? alias : undefined;
  };

  const start = async (): Promise<ShikiCore> => {
    const [shiki, engine, light, dark] = await Promise.all([
      importCore(),
      importEngine(),
      themes.light().then(unwrap),
      themes.dark().then(unwrap),
    ]);
    names = { light: nameOf(light), dark: nameOf(dark) };
    core = (await shiki.createHighlighterCore({
      themes: [light, dark],
      langs: [],
      engine: engine.createJavaScriptRegexEngine({ forgiving: true }),
    })) as ShikiCore;
    return core;
  };

  const loadOne = async (name: string): Promise<boolean> => {
    try {
      const shiki = await (starting ??= start());
      if (name !== 'ansi') await shiki.loadLanguage(unwrap(await languages[name]()));
      return true;
    } catch (error) {
      warn(error);
      return false;
    }
  };

  return {
    load(language) {
      const name = resolve(language);
      if (name === undefined) return Promise.resolve(false);
      let pending = loaded.get(name);
      if (!pending) loaded.set(name, (pending = loadOne(name)));
      return pending;
    },

    highlight(code, language, state) {
      const lang = resolve(language)!;
      const tokenize = (text: string) =>
        core.codeToTokens(text, {
          lang,
          themes: names,
          // `light` and `dark` name the variables the colours come back in.
          defaultColor: false,
          colorReplacements,
          grammarState: state,
          tokenizeMaxLineLength: longestLine,
          tokenizeTimeLimit: longestTime,
        }).tokens;
      // ANSI has no grammar state, and a line looks the same on its own.
      const tokens = lang === 'ansi' ? code.split('\n').flatMap(tokenize) : tokenize(code);
      return {
        lines: tokens.map((line) =>
          line.map(({ content, htmlStyle: style = {} }) => ({
            content,
            color: readable(style[`--shiki-light`]),
            darkColor: readable(style[`--shiki-dark`]),
            background: style[`--shiki-light-bg`],
            darkBackground: style[`--shiki-dark-bg`],
            fontStyle: style[`--shiki-light-font-style`],
            fontWeight: style[`--shiki-light-font-weight`],
            textDecoration: style[`--shiki-light-text-decoration`],
          })),
        ),
        state: lang === 'ansi' ? undefined : core.getLastGrammarState(tokens),
      };
    },
  };
}
