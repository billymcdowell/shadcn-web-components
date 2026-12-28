import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = fileURLToPath(new URL('../..', import.meta.url));

/** The two families of elements. `src/ai` does not have to exist yet. */
const families = [
  { family: 'components', subpathPrefix: '', tagPrefix: 'shadcn-' },
  { family: 'ai', subpathPrefix: 'ai/', tagPrefix: 'shadcn-ai-' },
];

/** Files Git ignores, so they are all that is left of a component of another branch. */
const generated = new Set(['llms.md', 'guide.mdx']);

/** Every public component folder under src/components and src/ai. */
export function listComponents() {
  return families.flatMap(({ family, subpathPrefix, tagPrefix }) => {
    const familyDir = join(rootDir, 'src', family);
    if (!existsSync(familyDir)) return [];
    return readdirSync(familyDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
      .filter((entry) => readdirSync(join(familyDir, entry.name)).some((file) => !generated.has(file)))
      .map((entry) => {
        const dir = join(familyDir, entry.name);
        return {
          family,
          name: entry.name,
          subpath: `${subpathPrefix}${entry.name}`,
          path: `src/${family}/${entry.name}`,
          dir,
          tagPrefix,
          tags: registeredTags(dir),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  });
}

/** Tag names a component folder registers with `@customElement`. */
function registeredTags(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.ts') && !/\.(stories|test)\.ts$/.test(file))
    .flatMap((file) => [...readFileSync(join(dir, file), 'utf8').matchAll(/@customElement\(['"]([^'"]+)['"]\)/g)])
    .map((match) => match[1]);
}
