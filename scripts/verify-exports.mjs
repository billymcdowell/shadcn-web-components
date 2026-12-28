/**
 * Checks the built package the way a consumer meets it: every component folder
 * and every path published in 0.2.1 resolves through `exports`, the root still
 * exports every name 0.2.1 did, each path exports what its types say, a bundler
 * that honours `sideEffects` still registers the elements, and the types for each
 * framework work.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from '@typescript/typescript6';
import { build } from 'esbuild';
import { listComponents, rootDir } from './lib/components.mjs';

const read = (path) => JSON.parse(readFileSync(join(rootDir, path), 'utf8'));
const { name: packageName } = read('package.json');
const baseline = read('scripts/baseline-0.2.1.json');
const components = listComponents();
const failures = [];

const subpaths = new Set([...baseline.subpaths, ...components.map((component) => component.subpath)]);

function resolve(subpath) {
  const specifier = subpath ? `${packageName}/${subpath}` : packageName;
  return fileURLToPath(import.meta.resolve(specifier));
}

for (const subpath of ['', ...subpaths]) {
  try {
    const target = resolve(subpath);
    if (!existsSync(target)) failures.push(`"${subpath || '.'}" points at a missing file: ${target}`);
    const types = target.replace(/\.js$/, '.d.ts');
    if (target.endsWith('.js') && !existsSync(types)) failures.push(`"${subpath || '.'}" has no types: ${types}`);
  } catch (error) {
    failures.push(`"${subpath || '.'}" does not resolve: ${error.message}`);
  }
}

/** The values a file of types declares, by name. */
function declaredValues(files) {
  const options = { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true };
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();
  const isValue = (symbol) => {
    if (symbol.declarations?.some((each) => each.isTypeOnly || each.parent?.parent?.isTypeOnly)) return false;
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return Boolean(target.flags & ts.SymbolFlags.Value);
  };
  return files.map((file) =>
    checker
      .getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file)))
      .filter(isValue)
      .map((symbol) => symbol.name),
  );
}

const modules = ['', 'styles', ...components.map((component) => component.subpath)].map((subpath) => ({
  subpath,
  file: resolve(subpath),
}));
const declared = declaredValues(modules.map(({ file }) => file.replace(/\.js$/, '.d.ts')));
for (const [index, { subpath, file }] of modules.entries()) {
  const exported = Object.keys(await import(pathToFileURL(file)));
  const missing = declared[index].filter((name) => !exported.includes(name));
  if (missing.length) failures.push(`"${subpath || '.'}" has types for ${missing.join(', ')} but does not export it`);
}

for (const blocked of ['_internal/modal']) {
  try {
    resolve(blocked);
    failures.push(`"${blocked}" must not be importable`);
  } catch (error) {
    if (error.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error;
  }
}

const strays = readdirSync(join(rootDir, 'dist'), { recursive: true }).filter((file) =>
  /\.(stories|test)\.|(^|\/)test\//.test(file),
);
if (strays.length) failures.push(`dist contains tests or stories: ${strays.join(', ')}`);

// Webpack and esbuild stop at a package that is not installed, unless its import
// is in a `try` of its own. Only then can an app leave the optional ones out.
const optional = Object.keys(read('package.json').peerDependenciesMeta).map((name) => name.replaceAll('.', String.raw`\.`));
const importOf = String.raw`import\(["'](?:${optional.join('|')})[/"']`;
for (const file of readdirSync(join(rootDir, 'dist'), { recursive: true }).filter((path) => path.endsWith('.js'))) {
  const code = readFileSync(join(rootDir, 'dist', file), 'utf8');
  const all = code.match(new RegExp(importOf, 'g'))?.length ?? 0;
  const guarded = code.match(new RegExp(String.raw`try\s*\{\s*return await ${importOf}`, 'g'))?.length ?? 0;
  if (all !== guarded) failures.push(`${file} imports an optional package outside a \`try\``);
}

async function bundle(specifier) {
  const result = await build({
    stdin: { contents: `import '${specifier}';`, resolveDir: rootDir },
    bundle: true,
    format: 'esm',
    write: false,
    external: ['lit', 'lit/*', 'chart.js', 'chart.js/*', 'shiki', 'shiki/*', '@floating-ui/dom', '@lit/context'],
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

async function expectRegistration(specifier, tags) {
  const output = await bundle(specifier);
  const dropped = tags.filter((tag) => !output.includes(`"${tag}"`));
  if (dropped.length) failures.push(`bundling ${specifier} drops ${dropped.join(', ')}; check "sideEffects"`);
}

/** Compiles a file of a consumer against the built package. */
function compile(name, contents, problem) {
  const dir = join(rootDir, 'node_modules', '.cache', 'verify-exports');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, contents);
  const options = ['--strict', '--skipLibCheck', '--module', 'nodenext', '--target', 'es2022', '--jsx', 'react-jsx'];
  try {
    execFileSync('npx', ['tsc', '--ignoreConfig', '--noEmit', ...options, file], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (error) {
    failures.push(`${problem}:\n${error.stdout}`);
  }
}

compile(
  'root-names.ts',
  `import { ${baseline.values.join(', ')} } from '${packageName}';
export const values = [${baseline.values.join(', ')}];
export type { ${baseline.types.join(', ')} } from '${packageName}';
`,
  'the root entry no longer exports every 0.2.1 name',
);

compile('styles.ts', `import '${packageName}/styles/tokens.css';\n`, 'TypeScript refuses to import the stylesheets');

for (const [file, entry] of [
  ['dom.ts', `import type { Dialog } from '${packageName}';`],
  ['dom-one.ts', `import type { Dialog } from '${packageName}/dialog';\nimport type {} from '${packageName}/dom';`],
]) {
  compile(
    file,
    `${entry}
export const listen = (dialog: Dialog) => dialog.addEventListener('dialog-open-change', ({ detail }) => detail.open);
`,
    'addEventListener does not know the events',
  );
}

compile(
  'react.tsx',
  `import type {} from '${packageName}/react';
export const right = <shadcn-button variant="outline" onClick={() => {}}>Save</shadcn-button>;
// @ts-expect-error -- no such variant
export const wrong = <shadcn-button variant="huge" />;
`,
  'the types for React do not work',
);

compile(
  'vue.ts',
  `import type {} from '${packageName}/vue';
import type { GlobalComponents } from 'vue';
type Button = InstanceType<GlobalComponents['shadcn-button']>['$props'];
export const right: Button = { variant: 'outline' };
// @ts-expect-error -- no such variant
export const wrong: Button = { variant: 'huge' };
`,
  'the types for Vue do not work',
);

compile(
  'svelte.ts',
  `import type {} from '${packageName}/svelte';
import type { SvelteHTMLElements } from 'svelte/elements';
type Button = SvelteHTMLElements['shadcn-button'];
export const right: Button = { variant: 'outline' };
// @ts-expect-error -- no such variant
export const wrong: Button = { variant: 'huge' };
`,
  'the types for Svelte do not work',
);

await expectRegistration(packageName, components.flatMap((component) => component.tags));
for (const component of components) {
  if (!component.tags.length) failures.push(`${component.name} registers no element`);
  await expectRegistration(`${packageName}/${component.subpath}`, component.tags);
}

if (failures.length > 0) {
  console.error('Export verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Verified ${subpaths.size + 1} package exports and ${components.length} component registrations.`);
