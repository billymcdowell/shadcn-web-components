/**
 * Checks every example against the components: each `<shadcn-…>` tag in the
 * guides, demos, stories and skills exists, and has each attribute, property
 * and event the example gives it. Each import from the package exists too.
 *
 * Run it after `npm run generate`, which writes the manifest it reads.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listComponents, rootDir } from './lib/components.mjs';

const read = (path) => readFileSync(join(rootDir, path), 'utf8');

const elements = new Map();
for (const module of JSON.parse(read('custom-elements.json')).modules) {
  for (const declaration of module.declarations ?? []) {
    if (!declaration.tagName) continue;
    const fields = (declaration.members ?? []).filter((member) => member.kind === 'field' && !member.privacy);
    elements.set(declaration.tagName, {
      names: new Set(fields.flatMap((field) => [field.name, field.attribute]).filter(Boolean)),
      attributes: new Set((declaration.attributes ?? []).map((attribute) => attribute.name)),
      events: new Set((declaration.events ?? []).map((event) => event.name).filter(Boolean)),
    });
  }
}

const everywhere =
  /^(?:id|class|className|slot|style|title|hidden|lang|dir|tabindex|tabIndex|role|autofocus|inert|part|exportparts|key|ref|popover|translate|draggable|contenteditable|aria-[a-z]+|data-[\w-]+|v-[\w:.-]+|bind:this|formControlName|formControl|#\w+|\*\w+)$/;
const nativeEvents = new Set(
  'click dblclick input change invalid submit focus blur focusin focusout keydown keyup pointerdown pointerup pointermove pointerenter pointerleave scroll load error'.split(' '),
);

/** Each tag in `text` with the names and values of its attributes. Values may hold `>`, in quotes or braces. */
function* tagsIn(text) {
  const opening = /<(shadcn-[a-z0-9-]+)(?=[\s/>])/g;
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    const attributes = [];
    let at = opening.lastIndex;
    for (;;) {
      at += /^\s*/.exec(text.slice(at))[0].length;
      if (at >= text.length || text[at] === '>' || text.startsWith('/>', at)) break;
      if (text[at] === '{') {
        at = closing(text, at);
        continue;
      }
      const name = /^[^\s=>/]+/.exec(text.slice(at))?.[0];
      if (!name) {
        at += 1;
        continue;
      }
      at += name.length;
      if (text[at] === '=') {
        const quote = text[at + 1];
        if (quote === '"' || quote === "'") at = text.indexOf(quote, at + 2) + 1 || text.length;
        else if (quote === '{' || quote === '$') at = closing(text, text.indexOf('{', at));
        else at += 1 + /^[^\s>]*/.exec(text.slice(at + 1))[0].length;
      }
      attributes.push(name);
    }
    yield { tag: match[1], attributes, line: text.slice(0, match.index).split('\n').length };
  }
}

/** The place after the brace that closes the one at `from`. */
function closing(text, from) {
  let depth = 0;
  for (let at = from; at < text.length; at += 1) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}' && (depth -= 1) === 0) return at + 1;
  }
  return text.length;
}

/** What is wrong with an attribute, as HTML, Lit, JSX, Vue, Svelte and Angular write them. */
function problemWith(tag, written) {
  const element = elements.get(tag);
  const event = /^(?:@|on|v-on:|\((?=.*\)$))([a-zA-Z][\w-]*)\)?/.exec(written)?.[1];
  if (event && !element.names.has(written)) {
    const known = element.events.has(event) || nativeEvents.has(event.toLowerCase());
    return known ? undefined : `has no event "${event}"`;
  }
  const name = written.replace(/^(?:v-bind:|[:.?[])/, '').replace(/^attr\./, '').replace(/(?:\.\w+)?\]?$/, '');
  if (everywhere.test(written) || everywhere.test(name) || element.names.has(name) || element.attributes.has(name)) return undefined;
  return `has no attribute or property "${name}"`;
}

const { name: packageName, exports } = JSON.parse(read('package.json'));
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
  for (const { tag, attributes, line } of tagsIn(read(file))) {
    tags += 1;
    const at = `${file}:${line}: <${tag}>`;
    if (!elements.has(tag)) problems.push(`${at} does not exist`);
    else problems.push(...attributes.map((name) => problemWith(tag, name)).filter(Boolean).map((problem) => `${at} ${problem}`));
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Checked ${tags} tags in ${files.length} files: each element, attribute and event exists.`);
