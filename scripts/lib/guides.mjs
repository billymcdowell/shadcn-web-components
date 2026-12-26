/** The guides of the site as Markdown files: who reads the package, or has no browser, cannot open a Storybook page. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootDir } from './components.mjs';

/** What each guide is for, in the order llms.txt lists them. */
const purposes = {
  'getting-started': 'npm or a CDN, tokens, attributes and properties, events, forms, and waiting for elements',
  'coming-from-react': 'what each part, prop and icon of shadcn/ui is here',
  react: 'types, properties, events, refs, forms and server rendering',
  vue: 'the compiler option, types, `v-model`, refs, forms and server rendering',
  svelte: 'types, binding, forms, the accessibility warning on buttons and server rendering',
  angular: 'the schema, bindings, and a value accessor for text fields',
  'ai-elements': 'how they fit together, a chat that streams with `fetch`, messages of the AI SDK, and untrusted text',
  tailwind: 'the stylesheet to load, and which classes reach what a component draws',
  theming: 'light and dark, themes copied from ui.shadcn.com, radius, and every token',
  'server-rendering': 'what a server sends, the flash before the elements start, and a strict Content Security Policy',
  accessibility: 'what the components do, and what your page has to do',
  'migrating-to-0.3': 'what changed since 0.2.1',
};

const storyId = (title) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}--docs`;

export function listGuides() {
  const guides = readdirSync(join(rootDir, 'src'))
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => ({ name: file.slice(0, -'.mdx'.length), page: readFileSync(join(rootDir, 'src', file), 'utf8') }))
    .map(({ name, page }) => ({ name, page, title: /<Meta title="([^"]+)" \/>/.exec(page)[1] }))
    .filter(({ title }) => title === 'Getting Started' || title.startsWith('Guides/'));

  const unlisted = guides.filter(({ name }) => !purposes[name]);
  if (unlisted.length) throw new Error(`scripts/lib/guides.mjs does not say what these are for: ${unlisted.map(({ name }) => name).join(', ')}`);

  const files = new Map(guides.map(({ name, title }) => [storyId(title), `${name}.md`]));
  const order = Object.keys(purposes);
  return guides
    .sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    .map(({ name, page }) => ({
      file: `${name}.md`,
      title: /^# (.*)$/m.exec(page)[1],
      purpose: purposes[name],
      text: page
        .slice(page.indexOf('# '))
        .replace(/\]\(\?path=\/docs\/([\w-]+)(#[^)]*)?\)/g, (link, id, place = '') => {
          if (!files.has(id)) throw new Error(`src/${name}.mdx links to ${id}, which is not a guide`);
          return `](${files.get(id)}${place})`;
        }),
    }));
}
