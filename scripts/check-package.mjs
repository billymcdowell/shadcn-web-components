/** Runs publint and "are the types wrong" against the packed package, and checks its contents. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { publint } from 'publint';
import { formatMessage } from 'publint/utils';
import { listComponents, rootDir } from './lib/components.mjs';

const run = (command, args) => execFileSync('npx', [command, ...args], { cwd: rootDir, stdio: 'inherit' });

const [packed] = JSON.parse(
  execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: rootDir, encoding: 'utf8' }),
);
const files = new Set(packed.files.map((file) => file.path));
const expected = [
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'README.md',
  'custom-elements.json',
  'vscode.html-custom-data.json',
  'web-types.json',
  'llms.txt',
  'dist/cdn.js',
  'cli/index.mjs',
  'cli/check.mjs',
  'cli/docs.mjs',
  'skills/use-shadcn-web-components/SKILL.md',
];
const missing = expected.filter((file) => !files.has(file));
const strays = [...files].filter((file) => /\.(stories|test)\.|(^|\/)(test|demo\.html|meta\.mjs)($|\/)/.test(file));
if (missing.length || strays.length) {
  console.error(`Package contents are wrong. Missing: ${missing.join(', ') || 'none'}. Should not ship: ${strays.join(', ') || 'none'}.`);
  process.exit(1);
}

const linked = ['llms.txt', ...[...files].filter((file) => file.startsWith('dist/guides/'))];
const broken = linked.flatMap((file) =>
  [...readFileSync(join(rootDir, file), 'utf8').matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)]
    .map(([, path]) => join(dirname(file), path))
    .filter((path) => !files.has(path))
    .map((path) => `${file} links to ${path}`),
);
if (broken.length || linked.length === 1) {
  console.error(broken.length ? `The package has no such file: ${broken.join(', ')}.` : 'The package has no guides.');
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
// The "./ai/*" pattern is declared ahead of the first AI element, so until there
// is one it matches nothing.
const noAiYet = !listComponents().some((component) => component.family === 'ai');
const { messages } = await publint({ pkgDir: rootDir, strict: true, pack: 'npm' });
const errors = messages.filter(
  (message) => !(noAiYet && message.code === 'EXPORTS_GLOB_NO_MATCHED_FILES' && message.path[1] === './ai/*'),
);
for (const message of errors) console.log(`publint ${message.type}: ${formatMessage(message, pkg)}`);
if (errors.some((message) => message.type === 'error')) process.exit(1);
console.log('publint passed.');

// attw cannot expand the "./*" export pattern, so it is given every entry point.
run('attw', [
  '--pack',
  '.',
  '--profile',
  'esm-only',
  '--entrypoints',
  '.',
  'styles',
  'dom',
  'react',
  'vue',
  'svelte',
  ...listComponents().map((component) => component.subpath),
]);
