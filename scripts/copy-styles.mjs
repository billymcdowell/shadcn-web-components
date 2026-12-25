import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listComponents } from './lib/components.mjs';
import { publishedStyles } from './lib/styles.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stylesDir = join(root, 'dist', 'styles');

mkdirSync(stylesDir, { recursive: true });

for (const file of publishedStyles) {
  copyFileSync(join(root, 'src', 'styles', file), join(stylesDir, file));
}

// The guide of each component, for coding agents that have only the package.
for (const { path } of listComponents()) {
  copyFileSync(join(root, path, 'llms.md'), join(root, path.replace(/^src/, 'dist'), 'llms.md'));
}
