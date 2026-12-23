/** Renders the agent documentation from the manifest and each component's meta.mjs. */

const packageName = '@billy_mcdowell/shadcn-web-components';

const defaultAccessibility =
  'Use visible labels for interactive controls, preserve logical DOM order, and do not remove focus indicators. Boolean attributes are enabled by presence, so omit them rather than writing `disabled="false"`.';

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

function renderElement(element) {
  const attrs = (element.attributes ?? []).map(attribute => [
    code(attribute.name), code(attribute.type?.text), code(attribute.default), esc(attribute.description || 'No description provided.'),
  ]);
  const events = (element.events ?? []).map(event => [
    code(event.name), code(event.type?.text || 'CustomEvent'), esc(event.description || 'Emitted by this element.'),
  ]);
  const slots = (element.slots ?? []).map(slot => [
    code(slot.name || 'default'), esc(slot.description || 'Element content.'),
  ]);
  const css = (element.cssProperties ?? []).map(prop => [code(prop.name), esc(prop.description || 'Style override.')]);
  return `### \`<${element.tagName}>\`\n\n${element.description || 'Part of this component family.'}\n\n**Attributes**\n\n${table(['Attribute', 'Type', 'Default', 'Purpose'], attrs)}\n\n**Events**\n\n${table(['Event', 'Type', 'When'], events)}\n\n**Slots**\n\n${table(['Slot', 'Purpose'], slots)}\n\n**CSS custom properties**\n\n${table(['Property', 'Purpose'], css)}`;
}

export function renderGuide(component, meta, elements) {
  const { name: slug, subpath } = component;
  const { title: name, summary, useWhen: when, avoidWhen: avoid, example, rules = defaultRules } = meta;
  const tags = elements.map(element => `\`<${element.tagName}>\``).join(', ');
  return `# ${name}\n\n> ${summary}\n\n- **Package:** \`${packageName}/${subpath}\`\n- **Elements:** ${tags}\n- **Source:** [${slug}.ts](./${slug}.ts)\n- **Stories:** [${slug}.stories.ts](./${slug}.stories.ts)\n\n## When to use\n\nUse ${name} for ${when}.\n\nDo not use it when ${avoid}.\n\n## Import\n\nImporting the component subpath registers every custom element in this component family:\n\n\`\`\`js\nimport '${packageName}/${subpath}';\n\`\`\`\n\n${meta.dependencies ? `**Dependencies:** ${meta.dependencies}\n\n` : ''}The package root also registers all components, but the subpath is preferable when the application only needs this family. Load the library design tokens once at application level; see [the root agent index](../../../llms.txt).\n\n## Example\n\n\`\`\`html\n${example}\n\`\`\`\n\nFor Lit templates, use the same markup inside a Lit \`html\` tagged template. Set non-string or frequently changing values with property bindings such as \`.value=\${value}\`; use \`?disabled=\${disabled}\` for boolean attributes and \`@event-name=\${handler}\` for events.${meta.guide ? `\n\n${meta.guide}` : ''}\n\n## Accessibility\n\n${meta.accessibility ?? defaultAccessibility}\n\n## Do\n\n- ${rules.do}\n- Keep the element hierarchy shown in the example when this is a compound component.\n- Listen to the documented public custom events at the component boundary.\n\n## Don't\n\n- ${rules.dont}\n- Do not query or style private nodes inside the shadow root.\n- Do not invent React-style props such as \`onValueChange\`; web components use attributes/properties and DOM events.\n\n## Public API\n\n${elements.map(renderElement).join('\n\n')}\n\n## Agent checklist\n\n1. Import the \`/${subpath}\` subpath exactly once in the application bundle.\n2. Use the documented element hierarchy and give interactive controls visible or accessible names.\n3. Use attributes for declarative initial values; use DOM properties for live values and non-string data.\n4. Subscribe with \`addEventListener\` or Lit's \`@event\` syntax using the exact event names above.\n5. Test keyboard operation, focus visibility, disabled state, and the relevant empty/error/open state.\n`;
}

export function renderIndex(entries) {
  const chooser = categories
    .map((heading) => {
      const lines = entries
        .filter(({ meta }) => meta.category === heading)
        .map(({ component, meta }) => `- [${meta.title}](./${component.path}/llms.md): ${meta.summary}`);
      return lines.length ? `### ${heading}\n\n${lines.join('\n')}` : '';
    })
    .filter(Boolean)
    .join('\n\n');

  return `# shadcn Web Components: agent index\n\n> AI-oriented routing and usage documentation for \`@billy_mcdowell/shadcn-web-components\`, a Lit-based custom-element library.\n\n## Start here\n\n- Install: \`npm install @billy_mcdowell/shadcn-web-components\`\n- Register one family: \`import '@billy_mcdowell/shadcn-web-components/button';\`\n- Register everything: \`import '@billy_mcdowell/shadcn-web-components';\`\n- Elements use the \`shadcn-\` prefix and work in plain HTML, Lit, React, Vue, Svelte, and other environments that support custom elements.\n- Load \`@billy_mcdowell/shadcn-web-components/styles/tokens.css\` once for the default design tokens (on a CDN, the file under \`dist/styles/\`). \`styles/reset.css\` is optional. The \`/styles\` JavaScript export contains Lit CSS helpers; it does not install the global token stylesheet.\n- Boolean attributes are true when present. Omit \`disabled\`, \`open\`, \`required\`, and similar attributes for false; never write \`disabled="false"\`.\n- Use DOM properties for live values, DOM events for changes, slots for composition, and CSS custom properties for supported theming. Do not reach into component shadow roots.\n\n## Component chooser\n\n${chooser}\n\n## Framework usage\n\n### Plain HTML or JavaScript\n\n\`\`\`html\n<script type="module">\n  import '@billy_mcdowell/shadcn-web-components/button';\n</script>\n<shadcn-button id="save">Save</shadcn-button>\n<script>\n  document.querySelector('#save').addEventListener('button-click', () => save());\n</script>\n\`\`\`\n\n### Lit\n\n\`\`\`ts\nimport { html } from 'lit';\nimport '@billy_mcdowell/shadcn-web-components/input';\n\nconst view = (value, onChange) => html\`\n  <shadcn-input\n    .value=\${value}\n    @input-change=\${onChange}\n  ></shadcn-input>\n\`;\n\`\`\`\n\n### React and JSX\n\nImport the registration subpath, use lowercase custom-element tags, and attach custom events through a ref/effect when the framework version does not map unknown \`on*\` props to DOM events. Pass live complex values through element properties. TypeScript JSX projects may need local custom-element intrinsic-element declarations derived from \`custom-elements.json\`.\n\n## Choosing related components\n\n- **Dialog vs Alert Dialog:** Dialog is general modal content; Alert Dialog requires an explicit decision for consequential actions.\n- **Sheet vs Drawer vs Sidebar:** Sheet is an edge modal, Drawer is a compact-screen/modal task surface, and Sidebar is persistent page structure.\n- **Select vs Native Select vs Radio Group vs Combobox:** Select is a custom popup for fixed options, Native Select prioritizes platform behavior, Radio Group keeps a small choice set visible, and Combobox adds typeahead filtering for longer lists.\n- **Calendar vs Date Picker:** Calendar is an inline date grid; Date Picker is a form field with trigger, popup, and validation.\n- **Table vs Data Table:** Table is semantic tabular markup; Data Table adds sorting, filtering, pagination, and row selection.\n- **Carousel vs Tabs:** Carousel scrolls through peer slides; Tabs switch labeled panels in place.\n- **Checkbox vs Switch vs Toggle:** Checkbox records a form choice, Switch immediately changes a setting, and Toggle represents a pressed toolbar action.\n- **Dropdown Menu vs Context Menu vs Menubar vs Command:** Dropdown Menu has a visible trigger, Context Menu is target-specific and gesture-opened, Menubar exposes persistent desktop-style command categories, and Command is a searchable keyboard-driven palette.\n- **Tooltip vs Hover Card vs Popover:** Tooltip is short non-interactive help, Hover Card is a preview, and Popover holds interactive supplemental content.\n- **Skeleton vs Spinner vs Progress:** Skeleton previews content shape, Spinner represents unknown duration, and Progress represents measurable completion.\n\n## Machine-readable API\n\nThe package includes \`custom-elements.json\`, the authoritative Custom Elements Manifest for tags, attributes, properties, events, slots, and CSS custom properties. The per-component guides combine that generated API with human decision guidance and examples. Regenerate them after updating the manifest with:\n\n\`\`\`sh\nnpm run generate\n\`\`\`\n`;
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
