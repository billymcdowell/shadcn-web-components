/** Writes what editors complete in HTML: VS Code's custom data, and web-types for JetBrains editors. */
import { describeAttribute } from './docs.mjs';
import { isSettable } from './frameworks.mjs';

const site = 'https://billymcdowell.github.io/shadcn-web-components/';

/** The address Storybook gives a component's guide, made from its title. */
function guideOf({ component, meta }) {
  const id = `${component.family === 'ai' ? 'AI Element Guides' : 'Component Guides'}-${meta.title}`;
  return `${site}?path=/docs/${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}--docs`;
}

/** What to offer inside the quotes. A boolean that is on by default is the only one that takes a value. */
function valuesOf(attribute) {
  const type = attribute.type?.text ?? '';
  if (type === 'boolean') return attribute.default === 'true' ? ['false'] : [];
  const parts = type.split(' | ');
  if (!parts.every((part) => /^'.*'$|^null$|^undefined$/.test(part))) return [];
  return parts.filter((part) => /^'.+'$/.test(part)).map((part) => part.slice(1, -1));
}

const isFlag = (attribute) => attribute.type?.text === 'boolean' && attribute.default !== 'true';

/** Leaves out what is empty, so that the files hold only what is known. */
const filled = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== '' && value?.length !== 0));

const list = (items = []) => items.map(({ name, description, type }) => filled({ name, description, type: type?.text }));

function forEach(entries, elements, render) {
  return entries.flatMap((entry) => elements.get(entry.component.path).map((element) => render(element, guideOf(entry), entry)));
}

/** `elements` maps each component folder to its declarations in the custom elements manifest. */
export function renderVsCodeData(entries, elements) {
  const tags = forEach(entries, elements, (element, url, { meta }) => ({
    name: element.tagName,
    description: { kind: 'markdown', value: element.description || meta.summary },
    attributes: (element.attributes ?? []).map((attribute) =>
      filled({
        name: attribute.name,
        description: describeAttribute(attribute),
        valueSet: isFlag(attribute) ? 'v' : undefined,
        values: valuesOf(attribute).map((name) => ({ name })),
      }),
    ),
    references: [{ name: `${meta.title} guide`, url }],
  }));
  return `${JSON.stringify({ version: 1.1, tags })}\n`;
}

export function renderWebTypes(entries, elements, { name, version }) {
  const tags = forEach(entries, elements, (element, url, { meta }) => ({
    name: element.tagName,
    description: element.description || meta.summary,
    'doc-url': url,
    attributes: (element.attributes ?? []).map((attribute) =>
      filled({
        name: attribute.name,
        description: describeAttribute(attribute),
        value: filled({ type: attribute.type?.text ?? 'string', default: attribute.default }),
      }),
    ),
    slots: list(element.slots?.filter((slot) => slot.name)),
    js: {
      properties: list((element.members ?? []).filter((member) => isSettable(member) && !member.deprecated)),
      events: list(element.events),
    },
    css: { properties: list(element.cssProperties), parts: list(element.cssParts) },
  }));
  const types = {
    $schema: 'https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json',
    name,
    version,
    'description-markup': 'markdown',
    contributions: { html: { elements: tags } },
  };
  return `${JSON.stringify(types)}\n`;
}
