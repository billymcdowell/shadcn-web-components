import { describe, expect, test, vi } from 'vitest';
import { get, mount, part, settle } from '../../../test/helpers.js';
import { createShikiHighlighter, setCodeHighlighter } from './index.js';
import type { CodeBlockContent, CodeHighlighter } from './index.js';

/*
 * A stand-in for Shiki, which colours the words `const` and `return`, and notes
 * what was asked of it.
 */
const shiki = vi.hoisted(() => ({
  imported: [] as string[],
  grammars: [] as string[],
  calls: [] as { code: string; state: unknown }[],
}));

vi.mock('./shiki.js', () => {
  const states = new WeakMap<object, number>();
  const core = {
    createHighlighterCore: async () => ({
      loadLanguage: async (grammar: { name: string }) => void shiki.grammars.push(grammar.name),
      codeToTokens(code: string, { grammarState }: { grammarState?: number }) {
        shiki.calls.push({ code, state: grammarState });
        const tokens = code.split('\n').map((line) =>
          // A line that is a colour comes back in that colour.
          line.startsWith('#')
            ? [{ content: line, htmlStyle: { '--shiki-light': line } }]
            : line
                .split(/(const|return)/)
                .filter(Boolean)
                .map((content) =>
                  content === 'const' || content === 'return'
                    ? { content, htmlStyle: { '--shiki-light': '#aa0000', '--shiki-dark': '#ff8888' } }
                    : { content, htmlStyle: {} },
                ),
        );
        states.set(tokens, (grammarState ?? 0) + tokens.length);
        return { tokens };
      },
      getLastGrammarState: (tokens: object) => states.get(tokens),
    }),
  };
  const grammar = (name: string) => async () => ({ default: { name } });
  return {
    importCore: async () => {
      shiki.imported.push('core');
      return core;
    },
    importEngine: async () => ({ createJavaScriptRegexEngine: () => ({}) }),
    shikiLanguages: { typescript: grammar('typescript'), python: grammar('python') },
    shikiThemes: { light: grammar('light'), dark: grammar('dark') },
  };
});

const markup = (attributes = '') =>
  `<shadcn-code-block><shadcn-code-block-content ${attributes}></shadcn-code-block-content></shadcn-code-block>`;
const content = (page: ParentNode) => get<CodeBlockContent>(page, 'shadcn-code-block-content');
const codeOf = (page: ParentNode) => part(content(page), 'code');
const lines = (page: ParentNode) => [...content(page).shadowRoot!.querySelectorAll<HTMLElement>('[part~="line"]')];
const keywords = (page: ParentNode) => [...codeOf(page).querySelectorAll<HTMLElement>('.text span')];
const box = (element: Element) => element.getBoundingClientRect();
const highlighted = (page: ParentNode) =>
  expect.poll(() => content(page).hasAttribute('data-highlighted'), { timeout: 10_000 }).toBe(true);
const source = 'const a = 1;\nreturn a;';

// The order matters: the first tests look at what has not been imported yet.
describe('highlighting', () => {
  test('loads nothing for code with no language, or a plain one', async () => {
    const page = await mount(markup('code="const a"') + markup('code="const b" language="text"'));
    await settle();

    expect(shiki.imported).toEqual([]);
    expect(keywords(page)).toEqual([]);
    expect(content(page).hasAttribute('data-highlighted')).toBe(false);
  });

  test('shows the code at once and colours it without moving it', async () => {
    const page = await mount('<div></div>');
    page.innerHTML = markup('code="const a = 1;&#10;return a;" language="ts" line-numbers');
    await content(page).updateComplete;
    expect(codeOf(page).textContent).toBe(source);
    expect(keywords(page)).toEqual([]);
    const before = lines(page).map((line) => box(line));

    await highlighted(page);

    expect(keywords(page).map((each) => each.textContent)).toEqual(['const', 'return']);
    expect(codeOf(page).textContent).toBe(source);
    expect(lines(page).map((line) => box(line))).toEqual(before);
    expect(shiki.grammars).toEqual(['typescript']);
  });

  test('changes colour with the theme, without highlighting again', async () => {
    const page = await mount(markup('code="const a" language="ts"'));
    await highlighted(page);
    const calls = shiki.calls.length;
    const colour = () => getComputedStyle(keywords(page)[0]).color;

    expect(colour()).toBe('rgb(170, 0, 0)');
    document.documentElement.setAttribute('data-theme', 'dark');
    expect(colour()).toBe('rgb(255, 136, 136)');
    expect(shiki.calls.length).toBe(calls);
  });

  test('loads a language once, and leaves one it does not know plain', async () => {
    const page = await mount(markup('code="return 1" language="py"') + markup('code="return 2" language="python"'));
    await highlighted(page);
    expect(shiki.grammars.filter((name) => name === 'python')).toHaveLength(1);

    const other = await mount(markup('code="const x" language="cobol"'));
    await settle();
    expect(codeOf(other).textContent).toBe('const x');
    expect(keywords(other)).toEqual([]);
  });

  test('goes on from the last whole line as code streams in', async () => {
    const page = await mount(markup('language="ts"'));
    content(page).code = 'const a = 1;\nconst b';
    await highlighted(page);
    const first = lines(page)[0];
    const keyword = keywords(page)[0];
    shiki.calls.length = 0;

    content(page).code = 'const a = 1;\nconst bee = 2';
    await content(page).updateComplete;
    // Coloured in the same update, so the new text is never seen plain.
    expect(keywords(page)).toHaveLength(2);
    content(page).code = 'const a = 1;\nconst bee = 2;\nret';
    await content(page).updateComplete;
    content(page).code = 'const a = 1;\nconst bee = 2;\nreturn';
    await content(page).updateComplete;

    expect(shiki.calls.map((call) => call.code)).not.toContain('const a = 1;');
    expect(shiki.calls.map((call) => call.code).join('|')).not.toContain('const a');
    expect(shiki.calls[shiki.calls.length - 1]).toEqual({ code: 'return', state: 2 });
    expect(lines(page)[0]).toBe(first);
    expect(keywords(page)[0]).toBe(keyword);
  });

  test('starts again for code that is not the same code grown', async () => {
    const page = await mount(markup('code="const a&#10;const b" language="ts"'));
    await highlighted(page);
    content(page).code = 'return c\nconst b';
    await settle();

    expect(keywords(page).map((each) => each.textContent)).toEqual(['return', 'const']);
  });

  test('works through long code a few lines at a time', async () => {
    const page = await mount(markup('language="ts"'));
    content(page).code = 'const a;\n'.repeat(1000);
    shiki.calls.length = 0;
    await content(page).updateComplete;
    expect(lines(page)).toHaveLength(1000);

    await highlighted(page);

    expect(keywords(page)).toHaveLength(1000);
    // Every line once, however many steps.
    expect(shiki.calls.reduce((total, call) => total + call.code.split('\n').length, 0)).toBe(1000);
  });

  test('gives the page a turn while it highlights long code', async () => {
    const page = await mount(markup(''));
    // For each step, whether a timer set during the first one has run by then.
    const turned: boolean[] = [];
    let ran = false;
    content(page).highlighter = {
      load: async () => true,
      highlight: (code) => {
        if (!turned.length) setTimeout(() => (ran = true));
        turned.push(ran);
        const until = performance.now() + 20;
        while (performance.now() < until);
        return { lines: code.split('\n').map((line) => [{ content: line }]) };
      },
    };
    content(page).code = 'const a;\n'.repeat(100);
    content(page).language = 'ts';
    await highlighted(page);

    expect(turned[0]).toBe(false);
    expect(turned[1]).toBe(true);
  });

  test('takes the colours of ansi output, and copies it without its codes', async () => {
    const page = await mount(markup('language="ansi"'));
    content(page).code = '\x1b[32mok\x1b[39m done';
    await settle();

    expect(codeOf(page).textContent).toContain('done');
    expect(content(page).text).toBe('ok done');
    expect(shiki.grammars).not.toContain('ansi');
  });

  test('keeps half transparent colours, which is ANSI dim, readable', async () => {
    const own = createShikiHighlighter();
    await own.load('typescript');
    // The stand-in gives back what a line that is a colour asks for.
    const [[dim], [solid]] = own.highlight('#1f232880\n#1f2328', 'typescript').lines;

    expect(dim.color).toBe('#1f2328b3');
    expect(solid.color).toBe('#1f2328');
  });

  test('takes the languages it is given', async () => {
    const own = createShikiHighlighter({ languages: { python: async () => ({ default: { name: 'mine' } }) } });
    expect(await own.load('typescript')).toBe(false);
    expect(await own.load('py')).toBe(true);
    expect(shiki.grammars).toContain('mine');
  });
});

describe('another highlighter', () => {
  const shout: CodeHighlighter = {
    load: async (language) => language === 'shout',
    highlight: (text) => ({
      lines: text.split('\n').map((line) => [{ content: line.toUpperCase(), color: '#0000aa' }]),
    }),
  };

  test('can be set for one block, or for all of them', async () => {
    const page = await mount(markup('code="hi" language="shout"'));
    content(page).highlighter = shout;
    await highlighted(page);
    expect(codeOf(page).textContent).toBe('HI');
    content(page).highlighter = null;
    await settle();
    expect(keywords(page)).toEqual([]);

    setCodeHighlighter(shout);
    const all = await mount(markup('code="yo" language="shout"'));
    await highlighted(all);
    expect(codeOf(all).textContent).toBe('YO');
    setCodeHighlighter(null);
    await settle();
    expect(keywords(all)).toEqual([]);
    setCodeHighlighter(createShikiHighlighter());
  });

  test('that throws leaves the code plain', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const page = await mount(markup('code="const a"'));
    content(page).highlighter = {
      load: async () => true,
      highlight: () => {
        throw new Error('no');
      },
    };
    content(page).language = 'ts';
    await settle();
    await settle();

    expect(codeOf(page).textContent).toBe('const a');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
