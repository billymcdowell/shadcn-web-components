/** Renders the agent documentation from the manifest and each component's meta.mjs. */
import { isSettable } from './frameworks.mjs';
import { definitionsFor } from './types.mjs';

const packageName = '@billy_mcdowell/shadcn-web-components';

/** The headings of the component chooser, in order. */
export const categories = [
  'Actions and selection',
  'Forms',
  'Overlays and disclosure',
  'Navigation',
  'Data and content',
  'Feedback',
  'AI elements',
];

const esc = (value = '') => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const code = (value) => value == null || value === '' ? '—' : `\`${esc(value)}\``;
const table = (headers, rows) =>
  `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n${rows.map(row => `| ${row.join(' | ')} |`).join('\n')}`;

/** What only a script can set: lists, functions and the like. */
const scriptProperties = (element) =>
  (element.members ?? []).filter((member) => isSettable(member) && !member.attribute && !member.deprecated);

const ariaPurpose = {
  'aria-label': 'The name that is read for it.',
  'aria-labelledby': 'Ids of the elements that name it.',
  'aria-controls': 'Ids of the elements it controls.',
};

/** The description, after what to use instead. The attribute of a deprecated property may be what to use. */
export function describeAttribute({ name, default: value, deprecated, description }) {
  const instead = deprecated && !String(deprecated).includes(`\`${name}\``) ? `Deprecated: ${deprecated}` : '';
  const words = /(?:^|-)(?:label|text|placeholder|error)$/.test(name) && value?.length > 2 && 'Built-in words, to translate or replace.';
  return [instead, description].filter(Boolean).join(' ') || ariaPurpose[name] || words || '';
}

function renderElement(element) {
  const attrs = (element.attributes ?? []).map(attribute => [
    code(attribute.name), code(attribute.type?.text), code(attribute.default), esc(describeAttribute(attribute) || 'No description provided.'),
  ]);
  const events = (element.events ?? []).map(event => [
    code(event.name), code(event.type?.text || 'CustomEvent'), esc(event.description || 'Emitted by this element.'),
  ]);
  const slots = (element.slots ?? []).map(slot => [
    code(slot.name || 'default'), esc(slot.description || 'Element content.'),
  ]);
  const css = (element.cssProperties ?? []).map(prop => [code(prop.name), esc(prop.description || 'Style override.')]);
  const properties = scriptProperties(element).map(property => [
    code(property.name), code(property.type?.text), code(property.default), esc(property.description),
  ]);
  const parts = (element.cssParts ?? []).map(part => [code(`::part(${part.name})`), esc(part.description || 'Part of the element.')]);
  const section = (heading, headers, rows) => rows.length ? `**${heading}**\n\n${table(headers, rows)}` : '';
  return [
    `### \`<${element.tagName}>\``,
    element.description || 'Part of this component family.',
    section('Attributes', ['Attribute', 'Type', 'Default', 'Purpose'], attrs),
    section('Properties without an attribute', ['Property', 'Type', 'Default', 'Purpose'], properties),
    section('Events', ['Event', 'Type', 'When'], events),
    section('Slots', ['Slot', 'Purpose'], slots),
    section('CSS custom properties', ['Property', 'Purpose'], css),
    section('CSS parts', ['Part', 'Purpose'], parts),
  ].filter(Boolean).join('\n\n');
}

/** How the types in the tables are defined. */
function renderTypes(elements) {
  const definitions = definitionsFor(
    elements.flatMap((element) =>
      [...(element.attributes ?? []), ...scriptProperties(element), ...(element.events ?? [])].map(({ type }) => type?.text ?? ''),
    ),
  );
  return definitions.length ? `### Types\n\n\`\`\`ts\n${definitions.join('\n\n')}\n\`\`\`` : '';
}

/** `imports` are the subpaths that register what the example uses. What holds for every component is in llms.txt. */
export function renderGuide(component, meta, elements, imports) {
  const { title: name, summary, useWhen, avoidWhen, example, dependencies, guide, accessibility, rules } = meta;
  const load = [...imports, 'styles/tokens.css'].map((path) => `import '${packageName}/${path}';`);
  const js = (lines) => `\`\`\`js\n${lines.join('\n')}\n\`\`\``;
  return `${[
    `# ${name}`,
    `> ${summary}`,
    `Use ${name} for ${useWhen}.`,
    `Do not use it when ${avoidWhen}.`,
    `Elements: ${elements.map((element) => `\`<${element.tagName}>\``).join(', ')}`,
    '## Example',
    js(load),
    `\`\`\`html\n${example}\n\`\`\``,
    dependencies,
    'The rules for every component, and how to use them in React, Vue, Svelte and Lit, are in `llms.txt` at the root of the package.',
    guide,
    accessibility && `## Accessibility\n\n${accessibility}`,
    rules && `## Rules\n\n- ${rules.do}\n- ${rules.dont}`,
    '## API',
    ...elements.map(renderElement),
    renderTypes(elements),
  ].filter(Boolean).join('\n\n')}\n`;
}

export function renderIndex(entries, { version, guides }) {
  const chooser = categories
    .map((heading) => {
      const lines = entries
        .filter(({ meta }) => meta.category === heading)
        .map(({ component, meta }) => `- [${meta.title}](${component.path.replace('src', 'dist')}/llms.md): ${meta.summary}`);
      return lines.length ? `### ${heading}\n\n${lines.join('\n')}` : '';
    })
    .filter(Boolean)
    .join('\n\n');

  return `# shadcn Web Components: agent index

> How to choose and use the components of \`@billy_mcdowell/shadcn-web-components\`, a library of custom elements built with Lit.

The links are files in the package, \`node_modules/@billy_mcdowell/shadcn-web-components/\`, and are served from \`https://billymcdowell.github.io/shadcn-web-components/\` too. \`npx @billy_mcdowell/shadcn-web-components docs button react\` prints them by name.

## Start here

- Install: \`npm install @billy_mcdowell/shadcn-web-components\`
- Register one component: \`import '@billy_mcdowell/shadcn-web-components/button';\`
- Register an AI element: \`import '@billy_mcdowell/shadcn-web-components/ai/chat';\`
- Register everything: \`import '@billy_mcdowell/shadcn-web-components';\`
- Load \`@billy_mcdowell/shadcn-web-components/styles/tokens.css\` once. Components have no colors or spacing without it. \`styles/reset.css\` is optional. The \`styles\` JavaScript export holds Lit styles, not the tokens.
- With Tailwind CSS 4, load \`styles/tailwind.css\` after \`tailwindcss\` in place of the tokens: it adds \`bg-primary\`, \`text-muted-foreground\` and the like. A class on an element sets its margin, width and place. What it draws takes \`[&::part(button)]:rounded-full\`, and so does the width of anything that opens: \`[&::part(content)]:max-w-lg\`.
- The page is light by default. \`class="dark"\` on any element makes it and its contents dark.
- Tags start with \`shadcn-\`, and AI elements with \`shadcn-ai-\`.
- A boolean attribute is on when present: omit it for off, and never write \`disabled="false"\`. A few are on by default, such as \`show-close-button\`; turn those off with \`="false"\` or by setting the property to \`false\`.
- Set arrays, objects and live values as properties.
- Do not reach into shadow roots. Style with CSS custom properties and \`::part()\`.
- Keep the parts of a component inside one another as its example shows: they find each other that way.
- Give every control a name: a \`shadcn-label\`, its own text, or \`aria-label\` if it is only an icon.
- The parts have the names they have in shadcn/ui, \`DialogTitle\` as \`<shadcn-dialog-title>\`, but there are no props such as \`onValueChange\` or \`asChild\`: listen for the event, and put your own control inside the element.
- There is no icon element. Put an \`<svg>\` with \`stroke="currentColor"\`, from Lucide for example, where React has \`<CheckIcon />\`: the component sizes it.

## Without a build step

One script has every element, their dependencies and the tokens. It needs no stylesheet and no import map:

\`\`\`html
<script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@${version}/dist/cdn.js"></script>
<shadcn-button>Save</shadcn-button>
\`\`\`

Import \`toast\` and the other exports from that same address.

## Events

- Events named \`…-open-change\`, \`…-value-change\`, \`…-checked-change\` and \`…-pressed-change\` fire before a user's change, and \`preventDefault()\` refuses it. Setting a property from a script fires nothing. Some AI elements also open themselves as their \`status\` changes, and say so with the reason \`status\`.
- Form controls fire \`input\` and \`change\`, as native ones do, and are submitted with their form under \`name\`.
- Buttons fire \`click\`.

## Check what you wrote

A browser says nothing about a tag, value or import that is wrong. This does, and says what to write instead:

\`\`\`bash
npx @billy_mcdowell/shadcn-web-components check
\`\`\`

## Guides

${guides.map(({ file, title, purpose }) => `- [${title}](dist/guides/${file}): ${purpose}`).join('\n')}

## Component chooser

Each links to its guide, with an example, its attributes, events and slots. Import \`dist/components/button\` as \`/button\`, and \`dist/ai/chat\` as \`/ai/chat\`.

${chooser}

## Frameworks

### Plain HTML

\`\`\`html
<script type="module">
  import '@billy_mcdowell/shadcn-web-components/button';
</script>
<shadcn-button id="save">Save</shadcn-button>
<script>
  document.querySelector('#save').addEventListener('click', () => console.log('saved'));
</script>
\`\`\`

### Lit

\`\`\`ts
import { html } from 'lit';
import '@billy_mcdowell/shadcn-web-components/input';

const view = (value: string, onInput: (event: Event) => void) => html\`
  <shadcn-input .value=\${value} @input=\${onInput}></shadcn-input>
\`;
\`\`\`

Bind values that change and values that are not strings as properties, with \`.value=\${value}\`. Use \`?disabled=\${disabled}\` for a boolean, and \`.showCloseButton=\${false}\` to turn off one that is on by default: removing its attribute leaves it on.

### React, Vue and Svelte

Add the element types to the type check with one import:

\`\`\`ts
import type {} from '@billy_mcdowell/shadcn-web-components/react'; // or /vue, /svelte
\`\`\`

- React 19 or newer. Listen with \`on\` and the exact event name, such as \`onselect-value-change\`; \`onClick\`, \`onInput\` and \`onChange\` work. React cannot hydrate these elements cleanly, so render them in the browser only.
- Vue: set \`compilerOptions.isCustomElement\` for tags that start with \`shadcn-\`. \`v-model\` works on \`shadcn-input\` and \`shadcn-textarea\`.
- Svelte 5: \`onselect-value-change={…}\`. \`bind:value\` does not work on these elements.
- Angular: add \`CUSTOM_ELEMENTS_SCHEMA\`.

Each has a guide, linked above.

## Choosing related components

- **Dialog vs Alert Dialog:** Dialog is general modal content; Alert Dialog requires an explicit decision for consequential actions.
- **Sheet vs Drawer vs Sidebar:** Sheet is an edge modal, Drawer is a panel that can be swiped away, and Sidebar is persistent page structure.
- **Select vs Native Select vs Radio Group vs Combobox:** Select is a custom popup for fixed options, Native Select prioritizes platform behavior, Radio Group keeps a small choice set visible, and Combobox adds typeahead filtering for longer lists.
- **Calendar vs Date Picker:** Calendar is an inline date grid; Date Picker is a form field with trigger, popup, and validation.
- **Table vs Data Table:** Table is semantic tabular markup; Data Table adds sorting, filtering, pagination, and row selection.
- **Carousel vs Tabs:** Carousel scrolls through peer slides; Tabs switch labeled panels in place.
- **Checkbox vs Switch vs Toggle:** Checkbox records a form choice, Switch immediately changes a setting, and Toggle represents a pressed toolbar action.
- **Dropdown Menu vs Context Menu vs Menubar vs Command:** Dropdown Menu has a visible trigger, Context Menu is target-specific and gesture-opened, Menubar exposes persistent desktop-style command categories, and Command is a searchable keyboard-driven palette.
- **Tooltip vs Hover Card vs Popover:** Tooltip is short non-interactive help, Hover Card is a preview, and Popover holds interactive supplemental content.
- **Skeleton vs Spinner vs Progress:** Skeleton previews content shape, Spinner represents unknown duration, and Progress represents measurable completion.

## Full API

[custom-elements.json](custom-elements.json) is the Custom Elements Manifest: every tag, attribute, property, event, slot, CSS part and CSS custom property.
`;
}

/** A Storybook page that shows a component's llms.md. */
export function renderStorybookGuide(component, meta) {
  const section = component.family === 'ai' ? 'AI Element Guides' : 'Component Guides';
  const file = `dist/${component.path.replace(/^src\//, '')}/llms.md`;
  return `import { Markdown, Meta } from '@storybook/addon-docs/blocks';
import guide from './llms.md?raw';

<Meta title="${section}/${meta.title}" />

For a coding agent: <a href="./${file}" target="_blank">this page as Markdown</a>.

<Markdown>{guide}</Markdown>
`;
}
