/** Prints a guide, so that nobody has to know where it is in the package. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { closest, readElements } from './lib/markup.mjs';

export const usage = 'docs [names]';
export const summary = 'Print the guides of components and subjects, such as `docs dialog react`. Without a name, the list of them all.';

const packageRoot = new URL('../', import.meta.url);

const guidesIn = (folder, prefix = '') =>
  readdirSync(new URL(`dist/${folder}/`, packageRoot), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(new URL(`dist/${folder}/${entry.name}/llms.md`, packageRoot)))
    .map((entry) => [`${prefix}${entry.name}`, `dist/${folder}/${entry.name}/llms.md`]);

export function run(args) {
  if (!args.length) {
    console.log(readFileSync(new URL('llms.txt', packageRoot), 'utf8'));
    return 0;
  }
  const subjects = readdirSync(new URL('dist/guides/', packageRoot)).map((file) => [file.slice(0, -'.md'.length), `dist/guides/${file}`]);
  const guides = new Map([...subjects, ...guidesIn('components'), ...guidesIn('ai', 'ai/')]);
  const elements = readElements();
  let code = 0;
  for (const asked of args) {
    // `dialog`, `DialogTitle` and `shadcn-dialog-title` all mean the guide of Dialog, and `chat` that of `ai/chat`.
    const name = asked.replace(/^<|>$/g, '').replace(/([a-z])([A-Z])/g, '$1-$2').replaceAll(' ', '-').toLowerCase();
    const found = [name, `ai/${name}`, elements.get(name)?.subpath, elements.get(`shadcn-${name}`)?.subpath].find((each) => guides.has(each));
    if (found) console.log(readFileSync(new URL(guides.get(found), packageRoot), 'utf8'));
    else {
      const near = closest(name, guides.keys());
      console.error(`There is no guide for "${asked}".${near ? ` Did you mean "${near}"?` : ''} \`docs\` without a name lists them all.`);
      code = 1;
    }
  }
  return code;
}
