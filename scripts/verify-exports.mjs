/**
 * Checks the built package the way a consumer meets it: every component folder
 * and every path published in 0.2.1 resolves through `exports`, the root still
 * exports every name 0.2.1 did, and a bundler that honours `sideEffects` still
 * registers the elements, and the types for each framework work.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
