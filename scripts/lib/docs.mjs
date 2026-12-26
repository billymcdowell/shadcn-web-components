/** Renders the agent documentation from the manifest and each component's meta.mjs. */
import { isSettable } from './frameworks.mjs';
import { definitionsFor } from './types.mjs';

const packageName = '@billy_mcdowell/shadcn-web-components';

const defaultAccessibility =
  'Use visible labels for interactive controls, preserve logical DOM order, and do not remove focus indicators.';

const defaultRules = {
  do: 'Prefer the component’s public attributes, properties, events, and slots over reaching into its shadow root.',
  dont: 'Do not recreate built-in component state with parallel classes or hidden DOM.',
};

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
const table = (headers, rows) => {
  if (!rows.length) return '_None._';
  return `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n${rows.map(row => `| ${row.join(' | ')} |`).join('\n')}`;
};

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
  const section = (heading, headers, rows) => (rows.length ? `\n\n**${heading}**\n\n${table(headers, rows)}` : '');
  return `### \`<${element.tagName}>\`\n\n${element.description || 'Part of this component family.'}\n\n**Attributes**\n\n${table(['Attribute', 'Type', 'Default', 'Purpose'], attrs)}${section('Properties without an attribute', ['Property', 'Type', 'Default', 'Purpose'], properties)}\n\n**Events**\n\n${table(['Event', 'Type', 'When'], events)}\n\n**Slots**\n\n${table(['Slot', 'Purpose'], slots)}\n\n**CSS custom properties**\n\n${table(['Property', 'Purpose'], css)}${section('CSS parts', ['Part', 'Purpose'], parts)}`;
}

/** How the types in the tables are defined. */
function renderTypes(elements) {
  const definitions = definitionsFor(
    elements.flatMap((element) =>
      [...(element.attributes ?? []), ...scriptProperties(element), ...(element.events ?? [])].map(({ type }) => type?.text ?? ''),
    ),
  );
  return definitions.length ? `\n\n### Types\n\n\`\`\`ts\n${definitions.join('\n\n')}\n\`\`\`` : '';
}

export function renderGuide(component, meta, elements) {
  const { name: slug, subpath } = component;
  const { title: name, summary, useWhen: when, avoidWhen: avoid, example, rules = defaultRules } = meta;
  const tags = elements.map(element => `\`<${element.tagName}>\``).join(', ');
  return `# ${name}\n\n> ${summary}\n\n- **Package:** \`${packageName}/${subpath}\`\n- **Elements:** ${tags}\n- **Source:** \`${component.path}/${slug}.ts\`\n\n## When to use\n\nUse ${name} for ${when}.\n\nDo not use it when ${avoid}.\n\n## Import\n\nImporting the component subpath registers every custom element in this component family:\n\n\`\`\`js\nimport '${packageName}/${subpath}';\n\`\`\`\n\n${meta.dependencies ? `**Dependencies:** ${meta.dependencies}\n\n` : ''}The package root also registers all components, but the subpath is preferable when the application only needs this family. Load \`${packageName}/styles/tokens.css\` once for the whole page.\n\n## Example\n\n\`\`\`html\n${example}\n\`\`\`\n\nFor Lit templates, use the same markup inside a Lit \`html\` tagged template. Set non-string or frequently changing values with property bindings such as \`.value=\${value}\`; use \`?disabled=\${disabled}\` for boolean attributes and \`@event-name=\${handler}\` for events. To turn off a boolean that is on by default, bind the property to \`false\`: removing the attribute leaves it on.${meta.guide ? `\n\n${meta.guide}` : ''}\n\n## Accessibility\n\n${meta.accessibility ?? defaultAccessibility}\n\n## Do\n\n- ${rules.do}\n- Keep the element hierarchy shown in the example when this is a compound component.\n- Listen to the documented public custom events at the component boundary.\n\n## Don't\n\n- ${rules.dont}\n- Do not query or style private nodes inside the shadow root.\n- Do not invent React-style props such as \`onValueChange\`; web components use attributes/properties and DOM events.\n\n## Public API\n\n${elements.map(renderElement).join('\n\n')}${renderTypes(elements)}\n\n## Agent checklist\n\n1. Import the \`/${subpath}\` subpath exactly once in the application bundle.\n2. Use the documented element hierarchy and give interactive controls visible or accessible names.\n3. Use attributes for declarative initial values; use DOM properties for live values and non-string data. A boolean attribute is on when present; turn off one that is on by default with \`="false"\`.\n4. Subscribe with \`addEventListener\` or Lit's \`@event\` syntax using the exact event names above.\n5. Test keyboard operation, focus visibility, disabled state, and the relevant empty/error/open state.\n`;
}

export function renderIndex(entries, { version }) {
  const chooser = categories
    .map((heading) => {
      const lines = entries
        .filter(({ meta }) => meta.category === heading)
        .map(({ component, meta }) => `- **${meta.title}** (\`${component.subpath}\`): ${meta.summary}`);
      return lines.length ? `### ${heading}\n\n${lines.join('\n')}` : '';
    })
    .filter(Boolean)
    .join('\n\n');

  return `# shadcn Web Components: agent index

> How to choose and use the components of \`@billy_mcdowell/shadcn-web-components\`, a library of custom elements built with Lit.

## Start here

- Install: \`npm install @billy_mcdowell/shadcn-web-components\`
- Register one component: \`import '@billy_mcdowell/shadcn-web-components/button';\`
- Register an AI element: \`import '@billy_mcdowell/shadcn-web-components/ai/chat';\`
- Register everything: \`import '@billy_mcdowell/shadcn-web-components';\`
- Load \`@billy_mcdowell/shadcn-web-components/styles/tokens.css\` once. Components have no colors or spacing without it. \`styles/reset.css\` is optional. The \`styles\` JavaScript export holds Lit styles, not the tokens.
- The page is light by default. \`class="dark"\` on any element makes it and its contents dark.
- Tags start with \`shadcn-\`, and AI elements with \`shadcn-ai-\`.
- A boolean attribute is on when present: omit it for off, and never write \`disabled="false"\`. A few are on by default, such as \`show-close-button\`; turn those off with \`="false"\` or by setting the property to \`false\`.
- Set arrays, objects and live values as properties.
- Do not reach into shadow roots. Style with CSS custom properties and \`::part()\`.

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

## Component chooser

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

### React, Vue and Svelte

Add the element types to the type check with one import:

\`\`\`ts
import type {} from '@billy_mcdowell/shadcn-web-components/react'; // or /vue, /svelte
\`\`\`

- React 19 or newer. Listen with \`on\` and the exact event name, such as \`onselect-value-change\`; \`onClick\`, \`onInput\` and \`onChange\` work. React cannot hydrate these elements cleanly, so render them in the browser only.
- Vue: set \`compilerOptions.isCustomElement\` for tags that start with \`shadcn-\`. \`v-model\` works on \`shadcn-input\` and \`shadcn-textarea\`.
- Svelte 5: \`onselect-value-change={…}\`. \`bind:value\` does not work on these elements.
- Angular: add \`CUSTOM_ELEMENTS_SCHEMA\`.

Each has a guide in the [Storybook](https://billymcdowell.github.io/shadcn-web-components/).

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

\`custom-elements.json\`, in the package, is the Custom Elements Manifest: every tag, attribute, property, event, slot, CSS part and CSS custom property. \`dist/components/<name>/llms.md\` and \`dist/ai/<name>/llms.md\`, also in the package, are the guide of each component, with examples.
`;
}

/** A Storybook page that shows a component's llms.md. */
export function renderStorybookGuide(component, meta) {
  const section = component.family === 'ai' ? 'AI Element Guides' : 'Component Guides';
  return `import { Markdown, Meta } from '@storybook/addon-docs/blocks';
import guide from './llms.md?raw';

<Meta title="${section}/${meta.title}" />

<Markdown>{guide}</Markdown>
`;
}
