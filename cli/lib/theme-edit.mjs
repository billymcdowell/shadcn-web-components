import { createHash } from 'node:crypto';

/**
 * Small text edits for the `theme` command. Nothing here parses a language: each
 * function finds one place with a plain scan and makes the smallest insertion that
 * is certainly right, keeping the file's line endings, quotes and indentation.
 * A function returns `null` when it is not certain, and the caller prints the line
 * for the person to add instead.
 */

/** The library's `tokens.css`, by package name, deep path, CDN URL or relative path into node_modules. */
export const tokensPattern = /shadcn-web-components(?:@[^/'"\s)]+)?\/(?:dist\/)?styles\/tokens(?:\.min)?\.css/;

export const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

/** @returns {{ bom: string, text: string }} */
export function splitBom(text) {
  return text.startsWith('﻿') ? { bom: '﻿', text: text.slice(1) } : { bom: '', text };
}

/** `./x.css` or `../a/x.css`, with forward slashes, from the folder of `fromDir` to `toFile` (both posix-style relative to one root). */
export function relativeSpecifier(fromDir, toFile) {
  const from = fromDir.split('/').filter((part) => part && part !== '.');
  const to = toFile.split('/').filter((part) => part && part !== '.');
  let shared = 0;
  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) shared += 1;
  const up = from.length - shared;
  const rest = to.slice(shared).join('/');
  return (up === 0 ? './' : '../'.repeat(up)) + rest;
}

/** Puts `line` on its own line after the statement that ends at `end`. */
function insertLineAfter(text, end, line, eol) {
  const lineEnd = text.indexOf('\n', end);
  const tail = text.slice(end, lineEnd === -1 ? text.length : lineEnd);
  if (tail.trim() !== '') return `${text.slice(0, end)}${eol}${line}${text.slice(end)}`;
  if (lineEnd === -1) return `${text}${eol}${line}`;
  return `${text.slice(0, lineEnd + 1)}${line}${eol}${text.slice(lineEnd + 1)}`;
}

function insertLineAt(text, start, line, eol) {
  return `${text.slice(0, start)}${line}${eol}${text.slice(start)}`;
}

const lineIndent = (text, index) => {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  return /^[ \t]*/.exec(text.slice(start, index))?.[0] ?? '';
};

/* The theme file's header ------------------------------------------------------------------- */

/** First line of every theme file the command writes. */
export const themeMarker = 'Theme for @billy_mcdowell/shadcn-web-components';

/** A short hash of the part of the file under the header, ignoring line endings and trailing spaces. */
export function checksum(body) {
  const normal = body.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trim();
  return createHash('sha256').update(normal).digest('hex').slice(0, 8);
}

/** @param {{ code: string, url: string, body: string, eol?: string }} input */
export function writeThemeFile({ code, url, body, eol = '\n' }) {
  const header = [
    '/*',
    ` * ${themeMarker}`,
    ` * Code: ${code}`,
    ` * Change it: ${url}`,
    ' * Written by the theme command. Edit freely: when you run it again, it asks first.',
    ` * Checksum: ${checksum(body)}`,
    ' */',
  ];
  return `${header.join(eol)}${eol}${body.replace(/\r\n/g, '\n').replace(/\n/g, eol)}`;
}

/**
 * Reads a theme file the command wrote.
 * @returns {{ code: string, edited: boolean, imports: string[] } | null} `null` when the file is not one of ours
 */
export function readThemeFile(text) {
  const { text: body } = splitBom(text);
  if (!body.slice(0, 600).includes(themeMarker)) return null;
  const match = /^\/\*[^]*?\*\/[ \t]*\r?\n?/.exec(body);
  if (!match || !match[0].includes(themeMarker)) return null;
  const code = /Code: (\S+)/.exec(match[0])?.[1] ?? '';
  const sum = /Checksum: ([0-9a-f]{8})/.exec(match[0])?.[1];
  const rest = body.slice(match[0].length);
  return { code, edited: sum !== checksum(rest), imports: cssImportSpecifiers(rest) };
}

/* CSS ---------------------------------------------------------------------------------------- */

/** End of the string or url() that starts at `i`, or -1. */
function skipString(text, i) {
  const quote = text[i];
  for (let j = i + 1; j < text.length; j += 1) {
    if (text[j] === '\\') j += 1;
    else if (text[j] === quote) return j + 1;
    else if (text[j] === '\n') return -1;
  }
  return -1;
}

/** End of a statement that ends in `;`, or -1 when a block opens first or the file ends. */
function statementEnd(text, from) {
  for (let i = from; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      i = skipString(text, i) - 1;
      if (i < 0) return -1;
    } else if (ch === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      if (close === -1) return -1;
      i = close + 1;
    } else if (ch === '(') {
      const close = text.indexOf(')', i);
      if (close === -1) return -1;
      i = close;
    } else if (ch === ';') return i + 1;
    else if (ch === '{' || ch === '}') return -1;
  }
  return -1;
}

/** The file or URL an `@import` names. */
function importSpecifier(statement) {
  const url = /^@import\s+url\(\s*(["']?)([^"')]+)\1\s*\)/i.exec(statement);
  if (url) return { spec: url[2], quote: url[1] };
  const plain = /^@import\s+(["'])([^"']+)\1/i.exec(statement);
  return plain ? { spec: plain[2], quote: plain[1] } : null;
}

/**
 * The statements a stylesheet may start with: comments, `@charset`, `@layer a, b;`,
 * `@import` and, in Sass, `@use` and `@forward`. An `@import` has to stay among them.
 * @param {string} text
 * @param {{ lineComments?: boolean }} [options]
 */
export function cssPrelude(text, { lineComments = false } = {}) {
  const items = [];
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) {
      i += 1;
      continue;
    }
    const start = i;
    if (text.startsWith('/*', i)) {
      const close = text.indexOf('*/', i + 2);
      if (close === -1) break;
      i = close + 2;
      items.push({ kind: 'comment', start, end: i });
    } else if (lineComments && text.startsWith('//', i)) {
      const close = text.indexOf('\n', i);
      i = close === -1 ? text.length : close;
      items.push({ kind: 'comment', start, end: i });
    } else if (text[i] === '@') {
      const name = /^@([\w-]+)/.exec(text.slice(i, i + 24))?.[1]?.toLowerCase();
      const known = name === 'charset' || name === 'layer' || name === 'import' || (lineComments && (name === 'use' || name === 'forward'));
      const end = known ? statementEnd(text, i) : -1;
      if (end === -1) break;
      i = end;
      const source = text.slice(start, end);
      items.push({ kind: name, start, end, ...(name === 'import' ? importSpecifier(source) : {}) });
    } else break;
  }
  return items;
}

/** @returns {boolean} */
export function isTokensSpecifier(spec) {
  return tokensPattern.test(spec);
}

/**
 * Where an `@import` goes in a stylesheet: after the one for `tokens.css` when there
 * is one, else after the last prelude statement that is not a comment, else first.
 * @param {string} text
 * @param {string} spec
 * @param {{ lineComments?: boolean }} [options]
 * @returns {{ text: string, after: string } | null} `null` when the stylesheet already imports `spec`
 */
export function addCssImport(text, spec, { lineComments = false } = {}) {
  const { bom, text: body } = splitBom(text);
  const eol = eolOf(body);
  const items = cssPrelude(body, { lineComments });
  const imports = items.filter((item) => item.kind === 'import');
  if (imports.some((item) => item.spec === spec)) return null;
  const quote = imports.find((item) => item.quote)?.quote || '"';
  const line = `@import ${quote}${spec}${quote};`;
  const tokens = imports.find((item) => isTokensSpecifier(item.spec ?? ''));
  const anchor = tokens ?? items.filter((item) => item.kind !== 'comment').at(-1);
  if (anchor) {
    return { text: bom + insertLineAfter(body, anchor.end, line, eol) };
  }
  return { text: bom + insertLineAt(body, 0, line, eol) };
}

/** Every `@import` specifier at the top of a stylesheet. */
export function cssImportSpecifiers(text, options) {
  return cssPrelude(splitBom(text).text, options)
    .filter((item) => item.kind === 'import')
    .map((item) => item.spec);
}

/* Scripts ------------------------------------------------------------------------------------ */

const importKeyword = /^([ \t]*)import(?![\w$])/gm;
const clauseCharacters = /[\w*${},\s]/;
const maxClause = 2000;

/** Static `import` statements of a module or of a `<script>` block. Linear: each statement is read once, with a cap on its clause. */
export function jsImports(text) {
  // Block comments are blanked, with their line breaks kept, so an import inside one is not found.
  const code = text.replace(/\/\*[^]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const found = [];
  for (const match of code.matchAll(importKeyword)) {
    let i = match.index + match[0].length;
    const limit = Math.min(code.length, i + maxClause);
    while (i < limit && clauseCharacters.test(code[i])) i += 1;
    const quote = code[i];
    if (quote !== '"' && quote !== "'") continue;
    const clause = code.slice(match.index + match[0].length, i);
    if (clause.trim() !== '' && !/(?:^|[\s}*])from\s*$/.test(clause)) continue;
    const close = code.indexOf(quote, i + 1);
    const spec = close === -1 ? '' : code.slice(i + 1, close);
    if (close === -1 || spec.includes('\n')) continue;
    let end = close + 1;
    while (code[end] === ' ' || code[end] === '\t') end += 1;
    const semi = code[end] === ';' ? ';' : '';
    found.push({ start: match.index, end: end + semi.length, indent: match[1], quote, spec, semi });
  }
  return found;
}

/** Index after the shebang, the leading comments and the directives (`'use client'`), where the first import may go. */
function afterDirectives(text) {
  let index = 0;
  const patterns = [/^#![^\n]*\n?/, /^[ \t\r\n]+/, /^\/\*[^]*?\*\/[ \t]*\r?\n?/, /^\/\/[^\n]*\n?/, /^(["'])use [\w ]+\1[ \t]*;?[ \t]*\r?\n?/];
  for (let found = true; found;) {
    found = false;
    for (const pattern of patterns) {
      const match = pattern.exec(text.slice(index));
      if (match && match[0] !== '') {
        index += match[0].length;
        found = true;
      }
    }
  }
  return index;
}

/**
 * Adds `import '<spec>';` to a module, after the import of `tokens.css` or else the last import.
 * @returns {{ text: string, after: string } | null} `null` when it is imported already
 */
export function addJsImport(text, spec) {
  const { bom, text: body } = splitBom(text);
  const eol = eolOf(body);
  const imports = jsImports(body);
  if (imports.some((item) => item.spec === spec)) return null;
  const tokens = imports.find((item) => isTokensSpecifier(item.spec));
  const anchor = tokens ?? imports.at(-1);
  if (anchor) {
    const line = `${anchor.indent}import ${anchor.quote}${spec}${anchor.quote}${anchor.semi}`;
    return { text: bom + insertLineAfter(body, anchor.end, line, eol) };
  }
  const at = afterDirectives(body);
  const line = `import '${spec}';`;
  return { text: bom + insertLineAt(body, at, line, eol) };
}

/**
 * The code part of a single-file component: the first `<script>` block of a Vue or Svelte
 * file, or the frontmatter of an Astro file. `null` when it has none.
 * @returns {{ start: number, end: number } | null}
 */
export function scriptRange(text, kind) {
  if (kind === 'astro') {
    const open = /^---[ \t]*\r?\n/.exec(text);
    if (!open) return null;
    const close = /\r?\n---[ \t]*(?:\r?\n|$)/.exec(text.slice(open[0].length - 1));
    if (!close) return null;
    const start = open[0].length;
    return { start, end: open[0].length - 1 + close.index + 1 };
  }
  const tag = /<script\b[^>]*>/i.exec(text);
  if (!tag) return null;
  const end = text.indexOf('</script>', tag.index + tag[0].length);
  return end === -1 ? null : { start: tag.index + tag[0].length, end };
}

/** The same as `addJsImport`, for a `.vue`, `.svelte` or `.astro` file. */
export function addComponentImport(text, spec, kind) {
  const { bom, text: body } = splitBom(text);
  const eol = eolOf(body);
  const range = scriptRange(body, kind);
  if (!range) {
    const line = `import '${spec}';`;
    const block = kind === 'astro' ? `---${eol}${line}${eol}---${eol}` : `<script${kind === 'vue' ? ' setup' : ''}>${eol}  ${line}${eol}</script>${eol}${eol}`;
    return { text: bom + block + body };
  }
  const inner = body.slice(range.start, range.end);
  const imports = jsImports(inner);
  if (imports.some((item) => item.spec === spec)) return null;
  const tokens = imports.find((item) => isTokensSpecifier(item.spec));
  const anchor = tokens ?? imports.at(-1);
  if (anchor) {
    const line = `${anchor.indent}import ${anchor.quote}${spec}${anchor.quote}${anchor.semi}`;
    const next = insertLineAfter(inner, anchor.end, line, eol);
    return { text: bom + body.slice(0, range.start) + next + body.slice(range.end) };
  }
  const indent = kind === 'astro' ? '' : '  ';
  const lead = inner.startsWith('\n') || inner.startsWith('\r\n') ? inner.slice(0, inner.indexOf('\n') + 1) : '';
  const next = `${lead}${indent}import '${spec}';${eol}${inner.slice(lead.length)}`;
  return { text: bom + body.slice(0, range.start) + next + body.slice(range.end) };
}

/* HTML --------------------------------------------------------------------------------------- */

/** The `href` of every stylesheet `<link>` and the `src` of every `<script>`. */
export function htmlReferences(text) {
  const found = [];
  for (const match of text.matchAll(/<link\b[^>]*>/gi)) {
    const href = /\shref\s*=\s*(["'])(.*?)\1/i.exec(match[0]);
    if (href && /\brel\s*=\s*["']?stylesheet/i.test(match[0])) found.push({ kind: 'link', start: match.index, end: match.index + match[0].length, spec: href[2], tag: match[0] });
  }
  for (const match of text.matchAll(/<script\b[^>]*>/gi)) {
    const src = /\ssrc\s*=\s*(["'])(.*?)\1/i.exec(match[0]);
    if (src) found.push({ kind: 'script', start: match.index, end: match.index + match[0].length, spec: src[2], tag: match[0] });
  }
  return found;
}

/**
 * Adds `<link rel="stylesheet" href="…">` after the link to `tokens.css`, or else at the end of `<head>`.
 * @returns {{ text: string, after: string } | null} `null` when the page links it already, or has no `<head>`
 */
export function addHtmlLink(text, href) {
  const { bom, text: body } = splitBom(text);
  const eol = eolOf(body);
  const links = htmlReferences(body).filter((item) => item.kind === 'link');
  if (links.some((item) => item.spec === href)) return { text, same: true };
  const tokens = links.find((item) => isTokensSpecifier(item.spec));
  if (tokens) {
    const quote = /href\s*=\s*(["'])/i.exec(tokens.tag)[1];
    const close = tokens.tag.endsWith('/>') ? ' />' : '>';
    const line = `${lineIndent(body, tokens.start)}<link rel=${quote}stylesheet${quote} href=${quote}${href}${quote}${close}`;
    return { text: bom + insertLineAfter(body, tokens.end, line, eol) };
  }
  const head = /<\/head\s*>/i.exec(body);
  if (!head) return null;
  const quote = links[0] ? /href\s*=\s*(["'])/i.exec(links[0].tag)[1] : '"';
  const tag = `<link rel=${quote}stylesheet${quote} href=${quote}${href}${quote}>`;
  const before = body.slice(0, head.index);
  const lineStart = before.lastIndexOf('\n') + 1;
  if (before.slice(lineStart).trim() !== '') return { text: bom + before + tag + body.slice(head.index) };
  const previous = before.slice(0, Math.max(lineStart - 1, 0)).split('\n').at(-1) ?? '';
  const indent = previous.trim() === '' ? `${before.slice(lineStart)}  ` : /^[ \t]*/.exec(previous)[0];
  return { text: bom + insertLineAt(body, lineStart, indent + tag, eol) };
}

/* Config arrays (angular.json `styles`, Nuxt `css`) ------------------------------------------ */

/**
 * Adds a string after every string in an array that names `tokens.css`.
 * @returns {{ text: string } | null} `null` when there is none, or the value is in the array already
 */
export function addAfterTokensInArray(text, value) {
  const eol = eolOf(text);
  const found = [...text.matchAll(/(["'])((?:(?!\1)[^\n\\])*)\1/g)].filter((match) => {
    if (!isTokensSpecifier(match[2])) return false;
    const before = text.slice(0, match.index).trimEnd().at(-1);
    return before === '[' || before === ',';
  });
  if (found.length === 0) return null;
  if (new RegExp(`(["'])${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`).test(text)) return null;
  let result = text;
  for (const match of found.reverse()) {
    const end = match.index + match[0].length;
    const item = `${match[1]}${value}${match[1]}`;
    const rest = /^(,?)[ \t]*(\r?\n)?/.exec(result.slice(end));
    const indent = lineIndent(result, match.index);
    if (!rest[2]) result = `${result.slice(0, end)}, ${item}${result.slice(end)}`;
    else if (rest[1]) result = `${result.slice(0, end + 1)}${eol}${indent}${item},${result.slice(end + 1)}`;
    else result = `${result.slice(0, end)},${eol}${indent}${item}${result.slice(end)}`;
  }
  return { text: result };
}

/** Adds `css: ['<value>'],` as the first option of `defineNuxtConfig({ … })`. */
export function addNuxtCssOption(text, value) {
  const open = /defineNuxtConfig\(\s*\{[ \t]*(\r?\n)/.exec(text);
  if (!open || /^\s*css\s*:/m.test(text)) return null;
  const eol = eolOf(text);
  const at = open.index + open[0].length;
  const next = /^([ \t]+)\S/m.exec(text.slice(at));
  const indent = next ? next[1] : '  ';
  const quote = /["']/.exec(text.slice(at, at + 400))?.[0] ?? "'";
  return { text: `${text.slice(0, at)}${indent}css: [${quote}${value}${quote}],${eol}${text.slice(at)}` };
}
