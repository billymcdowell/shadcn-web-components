/** Runs publint and "are the types wrong" against the packed package. */
import { execFileSync } from 'node:child_process';
import { listComponents, rootDir } from './lib/components.mjs';

const run = (command, args) => execFileSync('npx', [command, ...args], { cwd: rootDir, stdio: 'inherit' });

run('publint', ['--strict']);

// attw cannot expand the "./*" export pattern, so it is given every entry point.
run('attw', [
  '--pack',
  '.',
  '--profile',
  'esm-only',
  '--entrypoints',
  '.',
  'styles',
  ...listComponents().map((component) => component.subpath),
]);
