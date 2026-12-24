export default {
  title: 'Combobox',
  summary: 'A search field with a list of options that narrows as you type. One choice or several, with chips.',
  useWhen: 'choosing from a list long enough to search, or suggesting values for free text',
  avoidWhen: 'a short fixed set of options (use Select or Radio Group), or running commands (use Command)',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-label for="framework">Framework</shadcn-label>
<shadcn-combobox id="framework" name="framework" placeholder="Select a framework">
  <shadcn-combobox-input show-clear></shadcn-combobox-input>
  <shadcn-combobox-content>
    <shadcn-combobox-empty>No framework found.</shadcn-combobox-empty>
    <shadcn-combobox-list>
      <shadcn-combobox-item value="next.js" keywords="react">Next.js</shadcn-combobox-item>
      <shadcn-combobox-item value="sveltekit">SvelteKit</shadcn-combobox-item>
      <shadcn-combobox-item value="nuxt.js" keywords="vue">Nuxt.js</shadcn-combobox-item>
    </shadcn-combobox-list>
  </shadcn-combobox-content>
</shadcn-combobox>`,
  accessibility: `The field is a \`combobox\` and focus stays in it. The options are in a \`listbox\`, and the field names the highlighted one with \`aria-activedescendant\`. In a browser that cannot make that link from a shadow root, the highlighted option is announced instead. The number of results is announced as you type.

Name the combobox with a \`<label>\`, \`shadcn-label\`, \`shadcn-field\` or \`aria-label\`. A click on a label focuses it and does not open the list. Give the search field in a popup its own \`aria-label\`.

Down and Up open the list and then move, wrapping at the ends. Page Up and Page Down move ten. Home and End move the caret. Enter chooses. Alt+Down opens and Alt+Up chooses and closes. Escape closes the list; with the list closed it empties the field, and with an empty field it goes on to a surrounding dialog. Tab closes the list, chooses nothing and moves on.

With chips, Backspace in the empty field removes the last one. The arrow towards the start, at the start of the field, moves into the chips; there the arrows move and Backspace and Delete remove.

Text the component says or names can be changed: \`result-text\`, \`results-text\`, \`removed-text\`, \`trigger-label\`, \`clear-label\` and \`remove-label\`.`,
  dependencies: `Combobox uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
  rules: {
    do: 'Give every item its own `value`, name the combobox, and add `shadcn-combobox-empty`.',
    dont: 'Do not put buttons, links or fields inside an option.',
  },
  guide: `## Layouts

- A field: \`shadcn-combobox-input\` and \`shadcn-combobox-content\`.
- Several choices: add \`multiple\` and use \`shadcn-combobox-chips\` around a \`shadcn-combobox-chips-input\`.
- A button: \`shadcn-combobox-trigger\`, with a \`shadcn-combobox-input\` inside the content.

Put the items in a \`shadcn-combobox-list\` when the content also holds an empty message or a search field.

## Searching

Items are matched on their text and \`keywords\`, ignoring case and accents. Set \`filter\` to decide yourself:

\`\`\`js
combobox.filter = ({ label }, query) => label.toLowerCase().startsWith(query.toLowerCase());
\`\`\`

For results from a server, add \`disable-filter\`, listen for \`combobox-input-value-change\` and replace the items.

## The value

Only listed values can be chosen. With \`allow-custom-value\` the typed text is the value. With \`multiple\` use \`values\`; the form gets every one of them under \`name\`. A value may be set before its item exists.

A user's choice fires the cancelable \`combobox-value-change\` with \`{ value, values }\`, then \`input\` and \`change\`. Typing fires \`combobox-input-value-change\`. Setting a property from a script fires nothing.`,
};
