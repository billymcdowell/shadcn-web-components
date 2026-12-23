export default {
  title: 'Combobox',
  summary: 'A filterable, form-associated single-select with typeahead.',
  useWhen: 'choosing one option from a longer list where typing to filter helps discovery',
  avoidWhen: 'a short fixed set of mutually exclusive options; use Select or Radio Group',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-combobox name="framework" placeholder="Select a framework">
  <shadcn-combobox-input></shadcn-combobox-input>
  <shadcn-combobox-content>
    <shadcn-combobox-empty>No framework found.</shadcn-combobox-empty>
    <shadcn-combobox-item value="next.js" keywords="react">Next.js</shadcn-combobox-item>
    <shadcn-combobox-item value="sveltekit">SvelteKit</shadcn-combobox-item>
    <shadcn-combobox-item value="nuxt.js" keywords="vue">Nuxt.js</shadcn-combobox-item>
  </shadcn-combobox-content>
</shadcn-combobox>`,
  accessibility: `Include \`shadcn-combobox-input\` and \`shadcn-combobox-content\` in the documented hierarchy. Provide \`shadcn-combobox-empty\` when filtering can return no matches.`,
  rules: {
    do: `Keep every \`shadcn-combobox-item\` \`value\` unique and include input, content, empty state, and items in the documented hierarchy.`,
    dont: `Do not omit \`shadcn-combobox-input\`; the root element coordinates filtering and selection through its slotted children.`,
  },
  guide: `## Compound structure and filtering

The root coordinates keyboard navigation, filtering, and form submission. Required slotted children:

1. \`shadcn-combobox-input\` — editable trigger and filter field
2. \`shadcn-combobox-content\` — popup container for items
3. \`shadcn-combobox-empty\` — shown when filtering yields no matches
4. One or more \`shadcn-combobox-item\` elements with unique \`value\` attributes

Optional helpers: \`shadcn-combobox-group\`, \`shadcn-combobox-label\`, and \`shadcn-combobox-separator\`.

Listen for \`combobox-change\` when the selected item changes and \`combobox-open-change\` when the popup opens or closes.`,
};
