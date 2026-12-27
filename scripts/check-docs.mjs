/**
 * Checks every example against the components: each `<shadcn-…>` tag in the
 * guides, demos, stories and skills exists, and has each attribute, property,
 * event and value the example gives it. Each import from the package exists too.
 *
 * Run it after `npm run generate`, which writes the manifest it reads.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { problemInside } from '../cli/lib/drawn.mjs';
import { packageName, problemWith, problemWithName, readElements, tagsIn } from '../cli/lib/markup.mjs';
import { listComponents, rootDir } from './lib/components.mjs';

const read = (path) => readFileSync(join(rootDir, path), 'utf8');

const elements = readElements();
const { exports } = JSON.parse(read('package.json'));
const folders = new Map(listComponents().map(({ subpath, path }) => [`/${subpath}`, path]));

/** The names a component folder exports, or all of them. */
function exported(subpath) {
  const paths = subpath ? [folders.get(subpath)] : [...folders.values()];
  const own = subpath ? '' : read('src/index.ts');
  return new Set((own + paths.map((path) => read(`${path}/index.ts`)).join('\n')).match(/\b[A-Za-z]\w*\b/g));
}

/** What is wrong with the imports from the package in `text`. */
function* importProblems(text) {
  const imports = new RegExp(`(?:import|export)\\s+(?:type\\s+)?(?:\\{([^}]*)\\}\\s+from\\s+)?['"]${packageName}(/[^'"]*)?['"]`, 'g');
  for (const [, names = '', subpath = ''] of text.matchAll(imports)) {
    if (`.${subpath}` in exports) continue;
    if (subpath && !folders.has(subpath)) yield `nothing to import at "${packageName}${subpath}"`;
    else if (names.trim()) {
      const known = exported(subpath);
      for (const name of names.split(',').map((each) => each.trim().replace(/^type\s+|\s+as\s+.*$/g, ''))) {
        if (name && !known.has(name)) yield `"${packageName}${subpath}" exports no ${name}`;
      }
    }
  }
}

const files = ['README.md', 'llms.txt', 'examples/example.html']
  .concat(
    ['src', '.agents'].flatMap((dir) =>
      readdirSync(join(rootDir, dir), { recursive: true })
        .map((file) => join(dir, file))
        .filter((file) => /(?:\.mdx?|\.stories\.ts|demo\.html)$/.test(file)),
    ),
  )
  .sort();

const problems = [];
let tags = 0;
for (const file of files) {
  problems.push(...[...importProblems(read(file))].map((problem) => `${file}: ${problem}`));
  const text = read(file);
  for (const each of tagsIn(text)) {
    const { tag, attributes, index } = each;
    tags += 1;
    const element = elements.get(tag);
    const found = element
      ? [
          problemWithName(each, text),
          ...attributes.map((attribute) => problemWith(element, attribute, { isHtml: file.endsWith('.html') }) ?? problemInside(tag, attribute.name, attribute.value)),
        ]
      : ['does not exist'];
    const at = `${file}:${text.slice(0, index).split('\n').length}: <${tag}>`;
    problems.push(...found.filter(Boolean).map((problem) => `${at} ${problem}`));
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Checked ${tags} tags in ${files.length} files: each element, attribute and event exists.`);
