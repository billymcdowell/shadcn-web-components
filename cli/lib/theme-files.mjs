/**
 * Works out every change the `theme` command will make, as text in memory, and then
 * writes them all together. A failure while writing puts back what was already written.
 */
import { accessSync, constants, existsSync, mkdirSync, readdirSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  addAfterTokensInArray,
  addComponentImport,
  addCssImport,
  addHtmlLink,
  addJsImport,
  addNuxtCssOption,
  cssPrelude,
  eolOf,
  jsImports,
  readThemeFile,
  relativeSpecifier,
  splitBom,
  writeThemeFile,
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
  readCapped,
  readText,
  scanFiles,
  usesLineComments,
} from './theme-project.mjs';

export const themeFileName = 'shadcn-theme.css';
export const libraryName = '@billy_mcdowell/shadcn-web-components';

export { CommandError };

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
  const relative = path.relative(realpathSync(root), resolveReal(path.resolve(root, input)));
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new CommandError(`"${input}" is outside the project folder. Pick a path inside ${root}.`);
  }
  return relative.split(path.sep).join('/');
}

/* The plan ----------------------------------------------------------------------------------- */

const themeDirFor = (file) => path.posix.dirname(file);
const noteFor = (kind) => (kind === 'html' ? 'links it' : /json|nuxt/.test(kind) ? 'lists it' : 'imports it');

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
 *   state: 'new' | 'same' | 'replaced' | 'edited' | 'foreign',
 *   changes: Change[], install: string[], manual: { line: string, where: string } | null,
 *   unusedFonts: string[], staticPage: boolean, darkMode: boolean,
 *   overrides: { file: string, tokens: string[] }[], library: { spec: string, tooOld: boolean } | null,
 * }} Plan
 */

/**
 * @param {{
 *   project: { root: string, pkg: object | null },
 *   design: object, code: string, url: string,
 *   engine: { themeCss: Function, fontPackage: Function, fontImports: Function, fontCssUrls: Function },
 *   file?: string, env?: Record<string, string | undefined>,
 *   cdnVersion?: string,
 *   weights?: Record<string, number[]>, the extra weights of each font package that has a file for each
 * }} input
 * @returns {Plan}
 */
export function buildPlan({ project, design, code, url, engine, file, env, cdnVersion = 'latest', weights = {} }) {
  const { root, pkg } = project;
  const framework = detectFramework(root, pkg);
  const files = listFiles(root);
  const entries = findEntries(root, framework);
  const staticPage = framework === 'html' || (framework === 'other' && Boolean(entries.html) && !entries.entry);
  const preferred = [entries.mainCss, entries.entry, entries.html].filter(Boolean);
  const scan = scanFiles(root, files, preferred);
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
  let hostEol = '\n';
  try {
    if (host && exists(root, host.file)) hostEol = eolOf(readText(root, host.file));
  } catch {
    // too large to read: the theme file gets plain line breaks
  }
  const absTheme = path.join(root, themeFile);
  const oldTheme = exists(root, themeFile) ? readCapped(absTheme) : null;
  const eol = oldTheme ? eolOf(oldTheme) : hostEol;
  const previous = oldTheme ? readThemeFile(oldTheme) : null;

  const fonts = [design.font, design.heading, design.mono].filter((font) => font && font !== 'body');
  const packages = [...new Set(fonts.map((font) => engine.fontPackage(font)).filter(Boolean))];
  const fontFiles = staticPage ? engine.fontCssUrls : engine.fontImports;
  const imports = [...new Set(fonts.flatMap((font) => fontFiles(font, weights[engine.fontPackage(font)])))];
  if (staticPage) {
    if (!tokens) imports.push(`https://cdn.jsdelivr.net/npm/${libraryName}@${cdnVersion}/dist/styles/tokens.css`);
  } else {
    if (!tokens) imports.push(`${libraryName}/styles/tokens.css`);
  }
  const body = engine.themeCss(design, { imports });
  const text = writeThemeFile({ code, url, body, eol });
  const comparable = (value) => (value === null ? null : splitBom(value).text);
  /** @type {Plan['state']} */
  let state = 'new';
  if (oldTheme !== null) {
    if (!previous) state = 'foreign';
    else if (previous.edited) state = 'edited';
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
  const themeNames = new Set([...text.matchAll(/--([\w-]+)\s*:/g)].map((match) => match[1]));
  const overrides = [];
  const checkOverrides = (hostFile, hostText, spec) => {
    const found = overridesAfter({ root, engine, hostFile, hostText, spec, themeNames });
    overrides.push(...found);
  };
  if (importers.length > 0) {
    // The page loads it already: nothing else to change.
    for (const importer of importers) checkOverrides(importer.file, readText(root, importer.file), relativeSpecifier(themeDirFor(importer.file), themeFile));
  } else if (host) {
    let blocked = unwritable(root, host.file);
    let edit = null;
    if (!blocked) {
      try {
        edit = hostEdit({ root, host, themeFile });
      } catch (error) {
        if (!(error instanceof CommandError)) throw error;
        blocked = 'is larger than 1 MB';
      }
    }
    if (edit?.text !== undefined) {
      changes.push({ file: host.file, action: 'update', text: edit.text, old: readText(root, host.file), note: noteFor(host.kind) });
      checkOverrides(host.file, edit.text, relativeSpecifier(themeDirFor(host.file), themeFile));
    } else if (!edit?.same) {
      manual = manualLine(root, host, themeFile);
      if (blocked) manual.where = `${host.file}, which ${blocked}`;
    }
  } else {
    manual = { line: `import './${path.posix.basename(themeFile)}';`, where: 'the file where your app starts, below the import of tokens.css' };
  }
  if (oldTheme !== null && state !== 'same') {
    const blocked = unwritable(root, themeFile);
    if (blocked) throw new CommandError(`${themeFile} ${blocked}. Nothing was changed.`);
  }

  // What to install.
  const declared = new Set(Object.keys({ ...pkg?.dependencies, ...pkg?.devDependencies, ...pkg?.optionalDependencies }));
  const install = pkg && !staticPage ? [libraryName, ...packages].filter((name) => !declared.has(name)) : [];
  const unusedFonts = (previous?.imports ?? [])
    .flatMap((spec) => /^@fontsource(?:-variable)?\/[^/]+/.exec(spec)?.[0] ?? [])
    .filter((name) => !packages.includes(name))
    .filter((name, index, all) => all.indexOf(name) === index);

  const manager = pkg ? detectPackageManager(root, env).name : 'npm';
  const spec = pkg?.dependencies?.[libraryName] ?? pkg?.devDependencies?.[libraryName];
  const library = typeof spec === 'string' ? { spec, tooOld: isOlderThanThemes(spec) } : null;
  return { root, framework, packageManager: manager, themeFile, state, changes, install, manual, unusedFonts, staticPage, darkMode: scan.darkMode, overrides, library };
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
      if (existsSync(manifest) && detectFramework(path.join(root, dir), JSON.parse(readCapped(manifest).replace(/^\uFEFF/, '') || '{}')) !== 'other') found.push(dir);
    }
  }
  return found;
}

/** The one place that spells the line which loads the theme file, for each kind of host. */
function manualLine(root, host, themeFile) {
  const spec = relativeSpecifier(themeDirFor(host.file), themeFile);
  const where = `${host.file}${host.after ? ', straight after tokens.css' : ''}`;
  switch (host.kind) {
    case 'css':
      return { line: `@import '${spec}';`, where };
    case 'html':
      return { line: `<link rel="stylesheet" href="${spec.replace(/^\.\//, '')}">`, where };
    case 'angular-json':
      return { line: `"${themeFile}",`, where };
    case 'nuxt-config':
      return { line: `'${nuxtAlias(root, themeFile)}',`, where: `${where}, in the css option` };
    case 'nuxt-new':
      return { line: `css: ['${nuxtAlias(root, themeFile)}'],`, where: `${host.file}, in defineNuxtConfig({ … })` };
    default:
      return { line: `import '${spec}';`, where };
  }
}

/** The edit that makes `host` load the theme file: `{ text }`, `{ same: true }`, or `null` when it is not certain where. */
function hostEdit({ root, host, themeFile }) {
  const source = readText(root, host.file);
  const spec = relativeSpecifier(themeDirFor(host.file), themeFile);
  let edit;
  switch (host.kind) {
    case 'css':
      edit = addCssImport(source, spec, { lineComments: usesLineComments(host.file) });
      break;
    case 'js':
      edit = addJsImport(source, spec);
      break;
    case 'vue':
    case 'svelte':
    case 'astro':
      edit = addComponentImport(source, spec, host.kind);
      break;
    case 'html':
      edit = addHtmlLink(source, spec.replace(/^\.\//, ''));
      return edit?.same ? { same: true } : edit;
    case 'angular-json':
      edit = addAfterTokensInArray(source, themeFile);
      return edit;
    case 'nuxt-config':
      return addAfterTokensInArray(source, nuxtAlias(root, themeFile));
    case 'nuxt-new':
      return addNuxtCssOption(source, nuxtAlias(root, themeFile));
    default:
      return null;
  }
  return edit ?? { same: true };
}

/** The oldest version of the library that reads a theme file like ours. */
const firstThemeVersion = [0, 3];

/** Whether a version range in package.json starts below the first version with this theme format. @param {string} spec */
export function isOlderThanThemes(spec) {
  // Only a version range counts: not a path, a link, a git address or `workspace:`.
  const match = /^[\s^~<>=v]*(\d+)\.(\d+)/.exec(spec);
  if (!match) return false;
  const [major, minor] = [Number(match[1]), Number(match[2])];
  return major < firstThemeVersion[0] || (major === firstThemeVersion[0] && minor < firstThemeVersion[1]);
}

/**
 * The tokens the theme sets that a stylesheet sets again after the import of it, in that stylesheet or in
 * a relative stylesheet it imports after it. Those win over the theme.
 * @returns {{ file: string, tokens: string[] }[]}
 */
function overridesAfter({ root, engine, hostFile, hostText, spec, themeNames }) {
  const kind = kindOf(hostFile);
  const later = [];
  let tail = '';
  if (kind === 'css') {
    const items = cssPrelude(splitBom(hostText).text, { lineComments: usesLineComments(hostFile) });
    const index = items.findIndex((item) => item.kind === 'import' && item.spec === spec);
    if (index === -1) return [];
    const body = splitBom(hostText).text;
    tail = body.slice(items[index].end);
    later.push(...items.slice(index + 1).filter((item) => item.kind === 'import').map((item) => item.spec));
  } else if (kind === 'js') {
    const imports = jsImports(hostText);
    const index = imports.findIndex((item) => item.spec === spec);
    if (index === -1) return [];
    later.push(...imports.slice(index + 1).map((item) => item.spec));
  } else return [];
  const sources = [{ file: hostFile, text: tail }];
  for (const name of later) {
    if (!name.startsWith('.') || kindOf(name) !== 'css') continue;
    const file = path.posix.normalize(path.posix.join(path.posix.dirname(hostFile), name));
    try {
      if (exists(root, file)) sources.push({ file, text: readText(root, file) });
    } catch {
      // too large to read: skipped
    }
  }
  const found = [];
  for (const source of sources) {
    const tokens = [...new Set(engine.themedVariables(source.text))].filter((name) => themeNames.has(name));
    if (tokens.length > 0) found.push({ file: source.file, tokens });
  }
  return found;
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
