/** Finds the mistakes in `<shadcn-…>` markup that a browser says nothing about. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { problemInside } from './lib/drawn.mjs';
import { describeUnknown, eventMeant, packageName, problemWith, problemWithName, readElements, tagsIn, version } from './lib/markup.mjs';

export const usage = 'check [files or folders]';
export const summary = 'Find elements, attributes, values and events that do not exist, classes with no effect, and what is not imported.';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const source = /\.(?:html?|[cm]?[jt]sx?|vue|svelte|astro)$/;
const skipped = /^(?:\..*|node_modules|dist|build|out|coverage|vendor|storybook-static)$/;

/** The files in a folder that may hold what `wanted` matches. A bundle is too big to be somebody's source. */
function* filesIn(folder, wanted) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (skipped.test(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* filesIn(path, wanted);
    else if (wanted.test(entry.name) && statSync(path).size < 1_000_000) yield path;
  }
}

/** Blanks comments, and keeps every place in the text where it was. */
const withoutComments = (text) =>
  text.replace(/<!--[\s\S]*?-->|(?<![:"'`\w*])\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, (comment) => comment.replace(/\S/g, ' '));

/** The components that importing `subpath` registers: its own, and those it is made of. */
function registeredBy(subpath, found = new Set()) {
  const visited = new Set();
  const visit = (file) => {
    if (visited.has(file) || !existsSync(join(dist, file))) return;
    visited.add(file);
    const [, component] = /^(?:components\/)?((?:ai\/)?[^/]+)\/[^/]+$/.exec(file) ?? [];
    if (component) found.add(component);
    const code = readFileSync(join(dist, file), 'utf8');
    for (const [, path] of code.matchAll(/(?:^|[;\n])\s*(?:import|export)[^'"]*?["'](\.[^"']+)["']/g)) {
      visit(relative(dist, join(dist, file, '..', path)));
    }
  };
  visit(join(subpath.startsWith('ai/') ? '' : 'components', subpath, 'index.js'));
  return found;
}

/** The elements a script makes. */
const tagsMade = (text) =>
  [...text.matchAll(/(?:createElement|\bh)\(\s*['"](shadcn-[a-z0-9-]+)['"]/g)].map(({ 1: tag, index }) => ({ tag, index }));

/** What the project loads of this package, wherever it says so. */
function whatIsLoaded(project) {
  const loaded = { everything: false, tokens: false, tailwind: false, components: new Set() };
  const name = packageName.replace('/', '\\/');
  for (const file of filesIn(project, /(?:\.(?:html?|[cm]?[jt]sx?|vue|svelte|astro|s?css|less|php|erb|liquid|njk|hbs|twig)|angular\.json)$/)) {
    // The import of a type is gone when the code runs.
    const text = withoutComments(readFileSync(file, 'utf8')).replace(/import\s+type\s[^'"]*['"][^'"]*['"]/g, '');
    loaded.tailwind ||= text.includes('tailwindcss');
    // A copy of the script on the project's own server.
    if (/["'][^"'\s]*\/cdn\.js["']/.test(text)) loaded.everything = loaded.tokens = true;
    for (const [, path = ''] of text.matchAll(new RegExp(`${name}(?:@[^/'"\\s]+)?(\\/[^'"\`)\\s]*)?(?=['"\`)])`, 'g'))) {
      const subpath = path.replace(/^\/(?:dist\/)?(?:components\/)?/, '').replace(/\/?(?:index\.js)?$/, '');
      if (/styles\/(?:tokens|tailwind)\.css$/.test(subpath)) loaded.tokens = true;
      else if (subpath === 'cdn.js') loaded.everything = loaded.tokens = true;
      else if (subpath === '') loaded.everything = true;
      else registeredBy(subpath, loaded.components);
    }
  }
  return loaded;
}

/** Whether only a browser reads the markup in a file, so that names lose their capitals and `/>` closes nothing. */
const isHtml = (file, text) => /\.(?:html?|[cm]?ts|mjs)$/.test(file) || (/\.js$/.test(file) && /\bhtml`/.test(text));

function* problemsIn(file, elements, { selfCloses, events, tailwind }) {
  const text = withoutComments(readFileSync(file, 'utf8'));
  const html = isHtml(file, text);
  for (const each of tagsIn(text)) {
    const { tag, attributes, index, isSelfClosed } = each;
    const element = elements.get(tag);
    if (!element) {
      yield { tag, index, problem: `does not exist. ${describeUnknown(tag, elements)}` };
      continue;
    }
    if (isSelfClosed && html && !selfCloses) {
      yield { tag, index, problem: `is closed with "/>", which HTML ignores: what follows ends up inside it. Write </${tag}>.` };
    }
    const nameless = problemWithName(each, text);
    if (nameless) yield { tag, index, problem: nameless };
    for (const attribute of attributes) {
      const problem = problemWith(element, attribute, { isHtml: html, isProject: true }) ?? (tailwind || attribute.name === 'style' ? problemInside(tag, attribute.name, attribute.value) : undefined);
      if (problem) yield { tag, index: attribute.index, problem };
    }
  }
  for (const { tag, index } of tagsMade(text)) {
    if (!elements.has(tag)) yield { tag, index, problem: `does not exist. ${describeUnknown(tag, elements)}` };
  }
  // In React every component has `onValueChange`. Here the event has the name of its component.
  for (const { 1: name, index } of text.matchAll(/addEventListener\(\s*['"]((?:open|value|checked|pressed)-?change)['"]/gi)) {
    yield { index, problem: `No element fires "${name}". Its name starts with the component, such as "${eventMeant(name, events) ?? 'select-value-change'}".` };
  }
}

export function run(args) {
  const project = process.cwd();
  const elements = readElements();
  const missing = args.filter((path) => !existsSync(path));
  if (missing.length) {
    console.error(`There is no ${missing.join(', ')}.`);
    return 2;
  }
  const files = (args.length ? args : ['.']).flatMap((path) => (statSync(path).isDirectory() ? [...filesIn(path, source)] : [path]));
  const manifest = existsSync('package.json') ? readFileSync('package.json', 'utf8') : '';
  const selfCloses = manifest.includes('"@angular/core"');

  const inUse = files.filter((file) => readFileSync(file, 'utf8').includes('shadcn-'));
  const used = new Map();
  for (const file of inUse) {
    const text = withoutComments(readFileSync(file, 'utf8'));
    for (const tag of [...tagsIn(text), ...tagsMade(text)].map(({ tag }) => tag)) if (elements.has(tag) && !used.has(tag)) used.set(tag, file);
  }
  // The events that may be meant by a name such as `value-change`.
  const events = [...used.keys()].flatMap((tag) => elements.get(tag).currentEvents);

  const loaded = whatIsLoaded(project);
  const tailwind = loaded.tailwind || manifest.includes('"tailwindcss"');
  const lines = [];
  for (const file of inUse) {
    const text = readFileSync(file, 'utf8');
    for (const { tag, index, problem } of problemsIn(file, elements, { selfCloses, events, tailwind })) {
      const before = text.slice(0, index).split('\n');
      lines.push(`${relative(project, file)}:${before.length}:${before.at(-1).length + 1} ${tag ? `<${tag}> ` : ''}${problem}`);
    }
  }

  const mistakes = lines.length;
  const notLoaded = loaded.tokens || !used.size ? [] : [`import '${packageName}/styles/tokens.css'; // colors and spacing`];
  for (const [tag, file] of used) {
    const { subpath } = elements.get(tag);
    if (loaded.everything || loaded.components.has(subpath)) continue;
    loaded.components.add(subpath);
    notLoaded.push(`import '${packageName}/${subpath}'; // <${tag}> in ${relative(project, file)}`);
  }
  if (notLoaded.length) {
    lines.push(`${lines.length ? '\n' : ''}Nothing in this project loads these, so the elements stay plain text. Add once:`, ...notLoaded.map((line) => `  ${line}`));
    if (!manifest) lines.push(`Or, without a build step: <script type="module" src="https://cdn.jsdelivr.net/npm/${packageName}@${version}/dist/cdn.js"></script>`);
  }

  const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
  if (lines.length) console.error(`${lines.join('\n')}\n\n${count(mistakes + notLoaded.length, 'mistake')} in ${count(files.length, 'file')}.`);
  else if (used.size) console.log(`No mistakes in ${count(files.length, 'file')}: ${count(used.size, 'element')} used.`);
  else console.log(`No <shadcn-…> elements in ${count(files.length, 'file')}.`);
  return lines.length ? 1 : 0;
}
