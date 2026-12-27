/**
 * What the `theme` command learns about a project before it changes anything:
 * the folder, the package manager, the framework and the files where styles start.
 * It reads files and never writes.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import {
  cssImportSpecifiers,
  htmlReferences,
  isTokensSpecifier,
  jsImports,
  readThemeFile,
  scriptRange,
  splitBom,
  tokensPattern,
} from './theme-edit.mjs';

const skippedFolders = new Set([
  'node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', 'storage', 'target', 'public',
  '.next', '.nuxt', '.output', '.svelte-kit', '.astro', '.angular', '.turbo', '.cache', '.git', '.vercel', '.netlify',
]);
const styleExtensions = new Set(['.css', '.scss', '.sass', '.less']);
const scriptExtensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts']);
const componentKinds = { '.vue': 'vue', '.svelte': 'svelte', '.astro': 'astro' };
/** Pages and scripts that already switch dark mode on. */
const darkPattern = /class(?:Name)?\s*=\s*["'{][^"'>}]*\bdark\b|data-theme|classList[^\n;]{0,60}["']dark["']/;
const maxFiles = 4000;
const maxBytes = 1_000_000;

/** An error with a message for people, which the command prints without a stack. */
export class CommandError extends Error {}

/** The one way to read a file here: nothing over 1 MB is read. */
export function readCapped(file) {
  if (statSync(file).size > maxBytes) throw new CommandError(`${file} is larger than 1 MB, which is more than this command reads.`);
  return readFileSync(file, 'utf8');
}
export const readText = (root, rel) => readCapped(path.join(root, rel));
const exists = (root, rel) => existsSync(path.join(root, rel)) && statSync(path.join(root, rel)).isFile();

export const kindOf = (file) => {
  const extension = path.extname(file).toLowerCase();
  if (styleExtensions.has(extension)) return 'css';
  if (scriptExtensions.has(extension)) return 'js';
  if (extension === '.html' || extension === '.htm') return 'html';
  return componentKinds[extension] ?? null;
};

export const usesLineComments = (file) => /\.(scss|sass|less)$/i.test(file);

function readJson(file) {
  try {
    return JSON.parse(readCapped(file).replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

/**
 * The folder to work in: the nearest folder up from `cwd` with a package.json, or `cwd`
 * itself when that has an index.html and no package.json.
 * @returns {{ root: string, pkg: object | null, pkgText: string | null } | null}
 */
export function findProject(cwd, { home = homedir(), explicit = false } = {}) {
  if (cwd.split(path.sep).includes('node_modules')) {
    throw new CommandError('This folder is inside node_modules. Run the command in your project folder instead.');
  }
  const found = locate(cwd);
  if (!found) return null;
  const { root } = found;
  if (!explicit && (root === path.parse(root).root || root === home) && root !== cwd) {
    throw new CommandError(`The only project found is ${root}, above this folder. Run the command in your project folder, or pass --cwd.`);
  }
  if (found.pkgText !== null) {
    try {
      JSON.parse(found.pkgText.replace(/^\uFEFF/, ''));
    } catch (error) {
      throw new CommandError(`${path.join(root, 'package.json')} is not valid JSON (${error.message}). Fix it first. Nothing was changed.`);
    }
  }
  return found;
}

function locate(cwd) {
  const here = path.join(cwd, 'package.json');
  if (!existsSync(here) && existsSync(path.join(cwd, 'index.html'))) return { root: cwd, pkg: null, pkgText: null };
  for (let dir = cwd; ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'package.json');
    if (existsSync(file)) {
      const pkgText = readCapped(file);
      return { root: dir, pkg: readJson(file) ?? {}, pkgText };
    }
    if (path.dirname(dir) === dir) return null;
  }
}

const lockFiles = [
  ['pnpm-lock.yaml', 'pnpm'], ['pnpm-workspace.yaml', 'pnpm'], ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'], ['bun.lockb', 'bun'], ['package-lock.json', 'npm'], ['npm-shrinkwrap.json', 'npm'],
];

/**
 * The package manager of the project: a lock file in its folder or above, then the
 * `packageManager` field, then the program that started this command.
 * @returns {{ name: 'npm' | 'pnpm' | 'yarn' | 'bun', lockDir: string | null }}
 */
export function detectPackageManager(root, env = process.env) {
  const dirs = [];
  for (let dir = root; ; dir = path.dirname(dir)) {
    dirs.push(dir);
    if (path.dirname(dir) === dir) break;
  }
  for (const dir of dirs) {
    const present = lockFiles.filter(([file]) => existsSync(path.join(dir, file)));
    if (present.length === 0) continue;
    const field = String(readJson(path.join(dir, 'package.json'))?.packageManager ?? '').split('@')[0];
    // Two lock files: the one `packageManager` names, else the one written last.
    const named = present.find(([, name]) => name === field);
    const newest = [...present].sort((a, b) => statSync(path.join(dir, b[0])).mtimeMs - statSync(path.join(dir, a[0])).mtimeMs)[0];
    return { name: (named ?? newest)[1], lockDir: dir };
  }
  for (const dir of dirs) {
    const field = readJson(path.join(dir, 'package.json'))?.packageManager;
    const name = typeof field === 'string' ? field.split('@')[0] : '';
    if (['npm', 'pnpm', 'yarn', 'bun'].includes(name)) return { name, lockDir: null };
  }
  const agent = (env.npm_config_user_agent ?? '').split('/')[0];
  return { name: ['npm', 'pnpm', 'yarn', 'bun'].includes(agent) ? agent : 'npm', lockDir: null };
}

/** Every source file of the project, as paths relative to its folder. */
export function listFiles(root) {
  const found = [];
  const visit = (dir) => {
    let entries;
    try {
      entries = readdirSync(path.join(root, dir), { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (found.length >= maxFiles) return;
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!skippedFolders.has(entry.name) && !(entry.name.startsWith('.') && entry.name !== '.config')) visit(rel);
      } else if (entry.isFile() && (kindOf(entry.name) || /^(angular\.json|nuxt\.config\.\w+)$/.test(entry.name))) {
        found.push(rel);
      }
    }
  };
  visit('');
  return found;
}

const dependenciesOf = (pkg) => ({ ...pkg?.optionalDependencies, ...pkg?.peerDependencies, ...pkg?.devDependencies, ...pkg?.dependencies });

/** @returns {'next-app'|'next-pages'|'nuxt'|'astro'|'sveltekit'|'angular'|'react-router'|'laravel'|'vite'|'html'|'other'} */
export function detectFramework(root, pkg) {
  if (!pkg) return 'html';
  const deps = dependenciesOf(pkg);
  const has = (...names) => names.some((name) => name in deps);
  const any = (...files) => files.some((file) => exists(root, file));
  if (has('next')) {
    const app = ['app', 'src/app'].some((dir) => existsSync(path.join(root, dir)));
    const pages = ['pages', 'src/pages'].some((dir) => existsSync(path.join(root, dir)));
    return app || !pages ? 'next-app' : 'next-pages';
  }
  if (has('nuxt') || any('nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs')) return 'nuxt';
  if (has('astro')) return 'astro';
  if (has('@sveltejs/kit')) return 'sveltekit';
  if (has('@angular/core') || exists(root, 'angular.json')) return 'angular';
  if (has('@react-router/dev') || has('react-router') && any('react-router.config.ts', 'react-router.config.js')) return 'react-router';
  if (has('laravel-vite-plugin') || (exists(root, 'artisan') && exists(root, 'composer.json'))) return 'laravel';
  if (has('vite') || any('vite.config.ts', 'vite.config.js', 'vite.config.mjs', 'vite.config.mts')) return 'vite';
  return 'other';
}

const withExtensions = (stem, extensions) => extensions.map((extension) => `${stem}.${extension}`);

/** Files that load first, by framework, then by what is common. */
function entryCandidates(root, framework) {
  const scripts = ['tsx', 'ts', 'jsx', 'js', 'mjs'];
  switch (framework) {
    case 'next-app':
      return ['app', 'src/app'].flatMap((dir) => withExtensions(`${dir}/layout`, scripts));
    case 'next-pages':
      return ['pages', 'src/pages'].flatMap((dir) => withExtensions(`${dir}/_app`, scripts));
    case 'sveltekit':
      return ['src/routes/+layout.svelte'];
    case 'react-router':
      return withExtensions('app/root', scripts);
    case 'astro': {
      const layouts = existsSync(path.join(root, 'src/layouts'))
        ? readdirSync(path.join(root, 'src/layouts')).filter((name) => name.endsWith('.astro')).sort().map((name) => `src/layouts/${name}`)
        : [];
      return [...layouts, 'src/pages/index.astro'];
    }
    case 'nuxt':
      return ['app/app.vue', 'app.vue'];
    case 'laravel': {
      const config = ['ts', 'js', 'mjs', 'mts'].map((ext) => `vite.config.${ext}`).find((file) => exists(root, file));
      const named = config ? [...readText(root, config).matchAll(/["'`](resources\/[^"'`]+)["'`]/g)].map((match) => match[1]) : [];
      return [...named, 'resources/css/app.css', ...withExtensions('resources/js/app', scripts)];
    }
    default:
      return [];
  }
}

/** The scripts a page loads, from `<script src>` in its index.html, as paths in the project. */
export function htmlScripts(root, htmlFile) {
  const dir = path.posix.dirname(htmlFile);
  return htmlReferences(readText(root, htmlFile))
    .filter((item) => item.kind === 'script' && !/^(https?:)?\/\//.test(item.spec))
    .map((item) => path.posix.normalize(item.spec.startsWith('/') ? item.spec.slice(1) : path.posix.join(dir, item.spec)))
    .filter((file) => exists(root, file));
}

/** Style files and scripts named in `angular.json` under `styles`. */
function angularStyles(root) {
  const config = exists(root, 'angular.json') ? readJson(path.join(root, 'angular.json')) : null;
  const names = [];
  for (const project of Object.values(config?.projects ?? {})) {
    const build = project?.architect?.build ?? project?.targets?.build;
    for (const style of build?.options?.styles ?? []) names.push(typeof style === 'string' ? style : style?.input);
  }
  return names.filter((name) => typeof name === 'string' && !name.startsWith('node_modules') && styleExtensions.has(path.extname(name).toLowerCase()) && exists(root, name));
}

/** The first style file an entry file imports with a relative path. */
function firstStyleImport(root, file) {
  const kind = kindOf(file);
  let specs = [];
  const text = readText(root, file);
  if (kind === 'css') specs = [];
  else if (kind === 'js') specs = jsImports(text).map((item) => item.spec);
  else if (kind) {
    const range = scriptRange(text, kind);
    specs = range ? jsImports(text.slice(range.start, range.end)).map((item) => item.spec) : [];
  }
  for (const spec of specs) {
    if (!spec.startsWith('.') || !styleExtensions.has(path.extname(spec).toLowerCase()) || /\.module\./.test(spec)) continue;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
    if (exists(root, target)) return target;
  }
  return null;
}

const commonStyles = [
  ...['src', 'app', 'styles', 'src/styles', 'assets/css', 'app/assets/css', 'resources/css', 'css', '.'].flatMap((dir) =>
    ['globals', 'global', 'index', 'main', 'style', 'styles', 'app'].flatMap((name) => ['css', 'scss', 'less'].map((ext) => `${dir}/${name}.${ext}`)),
  ),
];

/**
 * The files where the page's styles and scripts start.
 * @returns {{ framework: string, mainCss: string | null, entry: string | null, html: string | null }}
 */
export function findEntries(root, framework) {
  const candidates = entryCandidates(root, framework);
  const html = ['index.html', 'public/index.html'].find((file) => exists(root, file)) ?? null;
  const viteEntries = html ? htmlScripts(root, html) : [];
  const generic = framework === 'vite' || framework === 'other' ? ['src/main', 'src/index', 'main', 'index'].flatMap((stem) => withExtensions(stem, ['tsx', 'ts', 'jsx', 'js'])) : [];
  const entries = [...candidates, ...viteEntries, ...generic].filter((file, index, all) => exists(root, file) && all.indexOf(file) === index);
  let mainCss = null;
  if (framework === 'angular') mainCss = angularStyles(root)[0] ?? null;
  for (const file of entries) {
    if (mainCss) break;
    mainCss = kindOf(file) === 'css' ? file : firstStyleImport(root, file);
  }
  mainCss ??= commonStyles.map((file) => path.posix.normalize(file)).find((file) => exists(root, file)) ?? null;
  const entry = entries.find((file) => kindOf(file) !== 'css') ?? null;
  return { framework, mainCss, entry, html };
}

/**
 * Where the project already uses `tokens.css`, and which files are theme files.
 * @returns {{ tokens: { file: string, kind: string } | null, themeFiles: string[], files: string[], darkMode: boolean }}
 */
export function scanFiles(root, files, preferred = []) {
  const themeFiles = [];
  const refs = [];
  let darkMode = false;
  for (const file of files) {
    let text;
    try {
      text = readText(root, file);
    } catch {
      continue;
    }
    const kind = kindOf(file);
    if (kind === 'css' && readThemeFile(text)) {
      themeFiles.push(file);
      continue;
    }
    if (!darkMode && darkPattern.test(text)) darkMode = true;
    if (!tokensPattern.test(text)) continue;
    const body = splitBom(text).text;
    let found = null;
    if (kind === 'css') found = cssImportSpecifiers(body, { lineComments: usesLineComments(file) }).some(isTokensSpecifier) ? 'css' : null;
    else if (kind === 'js') found = jsImports(body).some((item) => isTokensSpecifier(item.spec)) ? 'js' : null;
    else if (kind === 'html') found = htmlReferences(body).some((item) => isTokensSpecifier(item.spec)) ? 'html' : null;
    else if (kind) {
      const range = scriptRange(body, kind);
      found = range && jsImports(body.slice(range.start, range.end)).some((item) => isTokensSpecifier(item.spec)) ? kind : null;
    } else if (file.endsWith('angular.json')) found = 'angular-json';
    else if (/nuxt\.config\./.test(file)) found = 'nuxt-config';
    if (found) refs.push({ file, kind: found });
  }
  const rank = (ref) => {
    const index = preferred.indexOf(ref.file);
    return index === -1 ? 1000 + ref.file.split('/').length : index;
  };
  refs.sort((a, b) => rank(a) - rank(b));
  return { tokens: refs[0] ?? null, themeFiles, files, darkMode };
}

/**
 * The files that import the theme file `themeFile`, by the path they name.
 * @returns {{ file: string, kind: string, spec: string }[]}
 */
export function findThemeImports(root, files, themeFile) {
  const found = [];
  const base = path.posix.basename(themeFile);
  for (const file of files) {
    const kind = kindOf(file) ?? (file.endsWith('angular.json') ? 'angular-json' : /nuxt\.config\./.test(file) ? 'nuxt-config' : null);
    if (!kind) continue;
    let text;
    try {
      text = readText(root, file);
    } catch {
      continue;
    }
    if (!text.includes(base)) continue;
    const body = splitBom(text).text;
    let specs;
    if (kind === 'css') specs = cssImportSpecifiers(body, { lineComments: usesLineComments(file) });
    else if (kind === 'js') specs = jsImports(body).map((item) => item.spec);
    else if (kind === 'html') specs = htmlReferences(body).map((item) => item.spec);
    else if (kind === 'angular-json' || kind === 'nuxt-config') specs = [...body.matchAll(/["']([^"'\n]+)["']/g)].map((match) => match[1]);
    else {
      const range = scriptRange(body, kind);
      specs = range ? jsImports(body.slice(range.start, range.end)).map((item) => item.spec) : [];
    }
    for (const spec of specs) {
      const clean = spec.replace(/^~\/?/, '').replace(/^\//, '');
      const resolved = spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)) : path.posix.normalize(clean);
      const candidates = [resolved, path.posix.join('app', resolved), path.posix.join('src', resolved)];
      if (candidates.includes(themeFile) || (kind === 'nuxt-config' && candidates.some((c) => c.endsWith(`/${themeFile}`) || c === themeFile))) {
        found.push({ file, kind, spec });
        break;
      }
    }
  }
  return found;
}

export { exists };
