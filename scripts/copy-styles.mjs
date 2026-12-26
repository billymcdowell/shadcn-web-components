import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listComponents } from './lib/components.mjs';
import { listGuides } from './lib/guides.mjs';
import { publishedStyles } from './lib/styles.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stylesDir = join(root, 'dist', 'styles');

mkdirSync(stylesDir, { recursive: true });

for (const file of publishedStyles) {
  copyFileSync(join(root, 'src', 'styles', file), join(stylesDir, file));
}

// The guides, for coding agents that have only the package.
for (const { path } of listComponents()) {
  copyFileSync(join(root, path, 'llms.md'), join(root, path.replace(/^src/, 'dist'), 'llms.md'));
}

const guidesDir = join(root, 'dist', 'guides');
mkdirSync(guidesDir, { recursive: true });
for (const { file, text } of listGuides()) writeFileSync(join(guidesDir, file), text);
