import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishedStyles } from './lib/styles.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stylesDir = join(root, 'dist', 'styles');

mkdirSync(stylesDir, { recursive: true });

for (const file of publishedStyles) {
  copyFileSync(join(root, 'src', 'styles', file), join(stylesDir, file));
}
