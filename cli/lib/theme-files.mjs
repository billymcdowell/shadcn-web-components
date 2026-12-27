/**
 * Works out every change the `theme` command will make, as text in memory, and then
 * writes them all together. A failure while writing puts back what was already written.
 */
import { createHash } from 'node:crypto';
import { accessSync, constants, existsSync, statSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  addAfterTokensInArray,
  addComponentImport,
  addCssImport,
  addHtmlLink,
  addJsImport,
  addNuxtCssOption,
  cssImportSpecifiers,
  eolOf,
  relativeSpecifier,
  splitBom,
} from './theme-edit.mjs';
import {
  CommandError,
  detectFramework,
  detectPackageManager,
  exists,
  findEntries,
  findThemeImports,
  kindOf,
  listFiles,
  readText,
  scanFiles,
  themeMarker,
  usesLineComments,
} from './theme-project.mjs';

export const themeFileName = 'shadcn-theme.css';
export const libraryName = '@billy_mcdowell/shadcn-web-components';

/** An error with a message for people, which the command prints without a stack. */
export { CommandError };

/* The theme file's header ------------------------------------------------------------------- */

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
 * Reads a theme file the command wrote earlier.
 * @returns {{ code: string, edited: boolean, imports: string[] } | null} `null` when the file is not one of ours
 */
export function readThemeFile(text) {
  const { text: body } = splitBom(text);
  const match = /^\/\*[^]*?\*\/[ \t]*\r?\n?/.exec(body);
  if (!match || !match[0].includes(themeMarker)) return null;
  const code = /Code: (\S+)/.exec(match[0])?.[1] ?? '';
  const sum = /Checksum: ([0-9a-f]{8})/.exec(match[0])?.[1];
  const rest = body.slice(match[0].length);
  return { code, edited: sum !== checksum(rest), imports: cssImportSpecifiers(rest) };
}

/* Paths -------------------------------------------------------------------------------------- */

/** The part of `file` that exists, with its symlinks resolved, joined to the part that does not. */
function resolveReal(file) {
  const rest = [];
  let current = file;
  while (!existsSync(current)) {
    rest.unshift(path.basename(current));
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.join(realpathSync(current), ...rest);
}

/** Checks that a path stays inside the project, also through symlinks. @returns {string} the path relative to `root`, with forward slashes */
export function insideProject(root, input) {
  const absolute = path.resolve(root, input);
  const base = realpathSync(root);
  const relative = path.relative(base, resolveReal(absolute));
  const lexical = path.relative(root, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative) || lexical.startsWith('..') || path.isAbsolute(lexical)) {
    throw new CommandError(`"${input}" is outside the project folder. Pick a path inside ${root}.`);
  }
  return lexical.split(path.sep).join('/');
}

/* The plan ----------------------------------------------------------------------------------- */

const themeDirFor = (file) => path.posix.dirname(file);
const noteFor = (kind) => (kind === 'html' ? 'links it' : /json|nuxt/.test(kind) ? 'lists it' : 'imports it');
const importLine = (kind, spec) => (kind === 'css' ? `@import '${spec}';` : kind === 'html' ? `<link rel="stylesheet" href="${spec}">` : `import '${spec}';`);

/** Where a theme file goes when there is no stylesheet: a styles folder, not the folder of a page or component. */
function stylesFolder(root, framework, hostFile) {
  const existing = ['src/styles', 'src/css', 'styles', 'css'].find((dir) => existsSync(path.join(root, dir)));
  if (existing) return existing;
  if (framework === 'sveltekit') return 'src';
  if (framework === 'astro') return 'src/styles';
  return themeDirFor(hostFile);
}

/**
 * @typedef {{ file: string, action: 'create' | 'update', text: string, old: string | null, note: string }} Change
 * @typedef {{
 *   root: string, framework: string, packageManager: string, themeFile: string,
 *   state: 'new' | 'same' | 'replaced' | 'edited',
 *   changes: Change[], install: string[], manual: { line: string, where: string } | null,
 *   unusedFonts: string[], warnings: string[], staticPage: boolean,
 * }} Plan
 */

/**
 * @param {{
 *   project: { root: string, pkg: object | null },
 *   design: object, code: string, url: string,
 *   engine: { themeCss: Function, fontPackage: Function, fontCssUrl: Function },
 *   file?: string, env?: Record<string, string | undefined>,
 *   cdnVersion?: string,
 * }} input
 * @returns {Plan}
 */
export function buildPlan({ project, design, code, url, engine, file, env, cdnVersion = 'latest' }) {
  const { root, pkg } = project;
  const framework = detectFramework(root, pkg);
  const files = listFiles(root);
  const entries = findEntries(root, framework);
  const staticPage = framework === 'html' || (framework === 'other' && Boolean(entries.html) && !entries.entry);
  const preferred = [entries.mainCss, entries.entry, entries.html].filter(Boolean);
  const scan = scanFiles(root, files, preferred);
  const warnings = [];
  if (framework === 'other' && !file && !entries.mainCss && !entries.entry && !entries.html && isWorkspaceRoot(root, pkg)) {
    const apps = workspaceApps(root);
    throw new CommandError(`This is the root of a workspace and has no page of its own.\nRun the command in the app's folder${apps.length ? `, for example ${apps.slice(0, 3).join(', ')}` : ''}, or pass --cwd.`);
  }

  // Where the theme file lives: where you said, else where an earlier run put it, else next to the main stylesheet.
  let themeFile = file ? insideProject(root, file) : null;
  if (themeFile && !/\.css$/i.test(themeFile)) throw new CommandError(`The theme file must end in .css, not "${file}".`);
  if (!themeFile) {
    const imported = scan.themeFiles.find((candidate) => findThemeImports(root, files, candidate).length > 0);
    themeFile = imported ?? scan.themeFiles[0] ?? null;
  }
  const importers = themeFile ? findThemeImports(root, files, themeFile) : [];

  // Where the line goes that loads it.
  const tokens = scan.tokens;
  const hostFor = () => {
    if (tokens) return { ...tokens, after: true };
    if (staticPage && entries.html) return { file: entries.html, kind: 'html' };
    if (entries.mainCss) return { file: entries.mainCss, kind: 'css' };
    if (framework === 'nuxt') {
      const config = files.find((candidate) => /^nuxt\.config\.\w+$/.test(candidate));
      if (config) return { file: config, kind: 'nuxt-new' };
    }
    if (entries.entry) return { file: entries.entry, kind: kindOf(entries.entry) };
    if (entries.html) return { file: entries.html, kind: 'html' };
    return null;
  };
  const host = importers.length > 0 ? null : hostFor();

  if (!themeFile) {
    let dir;
    if (host?.kind === 'nuxt-new') dir = existsSync(path.join(root, 'app')) && exists(root, 'app/app.vue') ? 'app/assets/css' : 'assets/css';
    else if (tokens?.kind === 'css') dir = themeDirFor(tokens.file);
    else if (entries.mainCss) dir = themeDirFor(entries.mainCss);
    else if (host?.kind === 'html') dir = themeDirFor(host.file);
    else if (host) dir = stylesFolder(root, framework, host.file);
    else dir = existsSync(path.join(root, 'src')) ? 'src' : '.';
    themeFile = path.posix.normalize(path.posix.join(dir, themeFileName));
    insideProject(root, themeFile);
  }

  // The theme file itself.
  const hostEol = host && exists(root, host.file) ? eolOf(readText(root, host.file)) : '\n';
  const absTheme = path.join(root, themeFile);
  const oldTheme = existsSync(absTheme) ? readFileSync(absTheme, 'utf8') : null;
  const eol = oldTheme ? eolOf(oldTheme) : hostEol;
  const previous = oldTheme ? readThemeFile(oldTheme) : null;

  const fonts = [design.font, design.heading, design.mono].filter((font) => font && font !== 'body');
  const packages = [...new Set(fonts.map((font) => engine.fontPackage(font)).filter(Boolean))];
  const imports = [];
  if (staticPage) {
    for (const font of fonts) {
      const fontUrl = engine.fontCssUrl(font);
      if (fontUrl && !imports.includes(fontUrl)) imports.push(fontUrl);
    }
    if (!tokens) imports.push(`https://cdn.jsdelivr.net/npm/${libraryName}@${cdnVersion}/dist/styles/tokens.css`);
  } else {
    imports.push(...packages);
    if (!tokens) imports.push(`${libraryName}/styles/tokens.css`);
  }
  const body = engine.themeCss(design, { imports });
  const text = writeThemeFile({ code, url, body, eol });
  const comparable = (value) => (value === null ? null : splitBom(value).text);
  /** @type {Plan['state']} */
  let state = 'new';
  if (oldTheme !== null) {
    if (!previous || previous.edited) state = 'edited';
    else state = comparable(oldTheme) === text ? 'same' : 'replaced';
  }

  /** @type {Change[]} */
  const changes = [];
  if (state !== 'same') {
    const bom = oldTheme?.startsWith('﻿') ? '﻿' : '';
    changes.push({ file: themeFile, action: oldTheme === null ? 'create' : 'update', text: bom + text, old: oldTheme, note: oldTheme === null ? 'created' : 'replaced' });
  }

  // The line that loads it.
  let manual = null;
  if (importers.length > 0) {
    // The page loads it already: nothing else to change.
  } else if (host) {
    const edit = hostEdit({ root, host, themeFile });
    const blocked = unwritable(root, host.file);
    if (edit.text !== undefined && !blocked) {
      changes.push({ file: host.file, action: 'update', text: edit.text, old: readText(root, host.file), note: noteFor(host.kind) });
    } else if (edit.text !== undefined) {
      manual = { ...manualLine(root, host, themeFile), where: `${host.file}, which ${blocked}` };
    } else if (!edit.same) {
      manual = { line: edit.line, where: edit.where };
    }
  } else {
    const spec = relativeSpecifier(themeDirFor(themeFile), themeFile);
    manual = { line: importLine('js', spec), where: 'the file where your app starts, below the import of tokens.css' };
  }
  if (oldTheme !== null && state !== 'same') {
    const blocked = unwritable(root, themeFile);
    if (blocked) throw new CommandError(`${themeFile} ${blocked}. Nothing was changed.`);
  }

  // What to install.
  const declared = new Set(Object.keys({ ...pkg?.dependencies, ...pkg?.devDependencies, ...pkg?.optionalDependencies }));
  const install = pkg && !staticPage ? [libraryName, ...packages].filter((name) => !declared.has(name)) : [];
  const unusedFonts = (previous?.imports ?? [])
    .filter((spec) => /^@fontsource(-variable)?\//.test(spec) && !packages.includes(spec))
    .filter((spec, index, all) => all.indexOf(spec) === index);

  const manager = pkg ? detectPackageManager(root, env).name : 'npm';
  return { root, framework, packageManager: manager, themeFile, state, changes, install, manual, unusedFonts, warnings, staticPage };
}

/** Why a file cannot be edited, or `null`. */
function unwritable(root, file) {
  try {
    insideProject(root, file);
  } catch {
    return 'is outside the project folder (a link)';
  }
  try {
    accessSync(path.join(root, file), constants.W_OK);
    return null;
  } catch {
    return 'is read-only';
  }
}

const isWorkspaceRoot = (root, pkg) => Boolean(pkg?.workspaces) || exists(root, 'pnpm-workspace.yaml');

/** Folders one or two levels down in `apps/` and `packages/` that hold a project with a framework. */
function workspaceApps(root) {
  const found = [];
  for (const group of ['apps', 'packages']) {
    let names;
    try {
      names = readdirSync(path.join(root, group)).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      const dir = `${group}/${name}`;
      const manifest = path.join(root, dir, 'package.json');
      if (existsSync(manifest) && detectFramework(path.join(root, dir), JSON.parse(readFileSync(manifest, 'utf8').replace(/^\uFEFF/, '') || '{}')) !== 'other') found.push(dir);
    }
  }
  return found;
}

/** The line to add by hand for `host`. */
function manualLine(root, host, themeFile) {
  const spec = relativeSpecifier(themeDirFor(host.file), themeFile);
  const where = `${host.file}${host.after ? ', straight after tokens.css' : ''}`;
  if (host.kind === 'css') return { line: `@import '${spec}';`, where };
  if (host.kind === 'html') return { line: importLine('html', spec.replace(/^\.\//, '')), where };
  if (host.kind === 'angular-json') return { line: `"${themeFile}",`, where };
  if (host.kind === 'nuxt-config' || host.kind === 'nuxt-new') return { line: `'${nuxtAlias(root, themeFile)}',`, where: `${where}, in the css option` };
  return { line: `import '${spec}';`, where };
}

/** The edit that makes `host` load the theme file. Returns `{ text, after }`, `{ same: true }`, or the line to add by hand. */
function hostEdit({ root, host, themeFile }) {
  const source = readText(root, host.file);
  const dir = themeDirFor(host.file);
  const spec = relativeSpecifier(dir, themeFile);
  const manualFor = (kind, specifier = spec) => ({ line: importLine(kind, specifier), where: `${host.file}${host.after ? ', straight after tokens.css' : ''}` });
  let edit;
  switch (host.kind) {
    case 'css':
      edit = addCssImport(source, spec, { lineComments: usesLineComments(host.file) });
      return edit ? { text: edit.text, after: edit.after } : { same: true };
    case 'js':
      edit = addJsImport(source, spec);
      return edit ? { text: edit.text, after: edit.after } : { same: true };
    case 'vue':
    case 'svelte':
    case 'astro':
      edit = addComponentImport(source, spec, host.kind);
      return edit ? { text: edit.text, after: edit.after } : { same: true };
    case 'html': {
      const href = spec.replace(/^\.\//, '');
      edit = addHtmlLink(source, href);
      if (!edit) return manualFor('html', href);
      return edit.same ? { same: true } : { text: edit.text, after: edit.after };
    }
    case 'angular-json':
      edit = addAfterTokensInArray(source, themeFile);
      return edit ? { text: edit.text, after: 'after tokens.css' } : manualFor('json', themeFile);
    case 'nuxt-config': {
      const value = nuxtAlias(root, themeFile);
      edit = addAfterTokensInArray(source, value);
      return edit ? { text: edit.text, after: 'after tokens.css' } : manualFor('json', value);
    }
    case 'nuxt-new': {
      const value = nuxtAlias(root, themeFile);
      edit = addNuxtCssOption(source, value);
      return edit ? { text: edit.text, after: 'in the css option' } : { line: `css: ['${value}'],`, where: `${host.file}, in defineNuxtConfig({ … })` };
    }
    default:
      return manualFor('js');
  }
}

/** `~` is the source folder of Nuxt: `app/` when it has one. */
function nuxtAlias(root, themeFile) {
  const srcDir = exists(root, 'app/app.vue') ? 'app/' : '';
  return themeFile.startsWith(srcDir) ? `~/${themeFile.slice(srcDir.length)}` : `~~/${themeFile}`;
}

/* Writing ------------------------------------------------------------------------------------ */

/**
 * Writes every change. If one fails, the ones before it are put back.
 * @param {string} root
 * @param {Change[]} changes
 */
export function writeChanges(root, changes) {
  const done = [];
  const madeDirs = [];
  try {
    for (const change of changes) {
      const missing = [];
      for (let dir = path.dirname(path.join(root, change.file)); !existsSync(dir); dir = path.dirname(dir)) missing.unshift(dir);
      mkdirSync(path.dirname(path.join(root, change.file)), { recursive: true });
      madeDirs.push(...missing);
      // A link to a file is written through, so it stays a link.
      const target = existsSync(path.join(root, change.file)) ? realpathSync(path.join(root, change.file)) : path.join(root, change.file);
      const mode = change.old === null ? undefined : statSync(target).mode & 0o777;
      const temp = `${target}.${process.pid}.tmp`;
      writeFileSync(temp, change.text, mode === undefined ? undefined : { mode });
      renameSync(temp, target);
      done.push({ ...change, target });
    }
  } catch (error) {
    for (const change of done.reverse()) {
      if (change.old === null) rmSync(change.target, { force: true });
      else writeFileSync(change.target, change.old);
    }
    for (const dir of madeDirs.reverse()) {
      try {
        rmdirSync(dir);
      } catch {
        // not empty: leave it
      }
    }
    throw new CommandError(`Could not write ${error.path ?? 'a file'} (${error.code ?? error.message}). Nothing was changed.`);
  }
}
