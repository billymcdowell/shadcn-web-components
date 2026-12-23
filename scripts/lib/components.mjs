import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = fileURLToPath(new URL('../..', import.meta.url));

/** Every public component folder under src/components. */
export function listComponents() {
  return readdirSync(join(rootDir, 'src', 'components'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
    .map((entry) => {
      const dir = join(rootDir, 'src', 'components', entry.name);
      return { name: entry.name, subpath: entry.name, dir, tags: registeredTags(dir) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Tag names a component folder registers with `@customElement`. */
function registeredTags(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.ts') && !/\.(stories|test)\.ts$/.test(file))
    .flatMap((file) => [...readFileSync(join(dir, file), 'utf8').matchAll(/@customElement\(['"]([^'"]+)['"]\)/g)])
    .map((match) => match[1]);
}
