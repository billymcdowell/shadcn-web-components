/**
 * Checks the built package the way a consumer meets it: every component folder
 * and every path published in 0.2.1 resolves through `exports`, and a bundler
 * that honours `sideEffects` still registers the elements.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

for (const blocked of ['_internal/menu-keyboard', '_internal/modal-surface']) {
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
    external: ['lit', 'lit/*', 'chart.js', 'chart.js/*', '@floating-ui/dom', 'focus-trap', '@lit/context'],
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

async function expectRegistration(specifier, tags) {
  const output = await bundle(specifier);
  const dropped = tags.filter((tag) => !output.includes(`"${tag}"`));
  if (dropped.length) failures.push(`bundling ${specifier} drops ${dropped.join(', ')}; check "sideEffects"`);
}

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
