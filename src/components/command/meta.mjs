export default {
  title: 'Command',
  summary: 'A search field over a list of commands, ranked as you type.',
  useWhen: 'searching actions or pages, often in a dialog opened by a shortcut',
  avoidWhen: 'choosing a form value (use Combobox or Select), or a few actions beside a button (use Dropdown Menu)',
  category: 'Overlays and disclosure',
  gallery: 'Actions and forms',
  example: `<shadcn-command>
  <shadcn-command-input placeholder="Type a command or search..."></shadcn-command-input>
  <shadcn-command-list>
    <shadcn-command-empty>No results found.</shadcn-command-empty>
    <shadcn-command-group heading="Suggestions">
      <shadcn-command-item value="calendar">Calendar</shadcn-command-item>
      <shadcn-command-item value="settings">Settings <shadcn-command-shortcut>⌘S</shadcn-command-shortcut></shadcn-command-item>
    </shadcn-command-group>
  </shadcn-command-list>
</shadcn-command>`,
  accessibility: `The field is a \`combobox\` and focus stays in it. The items are in a \`listbox\`, and the field names the active one with \`aria-activedescendant\`. In a browser that cannot make that link from a shadow root, the active item is announced instead. A group is named by its heading. The number of results is announced as you type. With nothing to choose, the list is not a listbox and the empty message is read as text.

The first item is active. Up and Down move, stopping at the ends unless \`loop\`; Home and End jump; Alt with Up or Down moves by group; Enter chooses. Ctrl+N, J, P and K move too unless \`vim-bindings="false"\`. Disabled items are skipped.

\`shadcn-command-dialog\` is a modal dialog named "Command menu"; set \`aria-label\` to name it. Escape closes it and returns focus.`,
  dependencies: `Command Dialog uses Dialog. Command itself needs nothing extra.`,
  rules: {
    do: 'Give every item a `value` with the words people will type, add `keywords` for other words, and add `shadcn-command-empty`.',
    dont: 'Do not put buttons, links or fields inside an item.',
  },
  guide: `## Search

Items are ranked on their \`value\` (or text) and \`keywords\`, best first, as [cmdk](https://github.com/pacocoursey/cmdk) ranks them, ignoring accents. Groups are ordered by their best item. Set \`filter\` to rank yourself: it returns 0 to leave an item out, and higher numbers come first. For results from a server, add \`disable-filter\` and replace the items.

\`value\` on the command is the search text. A user's typing fires the cancelable \`command-value-change\`.

## Choosing

\`command-select\` fires on the chosen item with \`{ value }\`, so you can listen on an item or on the menu.

## In a dialog

\`\`\`js
const dialog = document.querySelector('shadcn-command-dialog');
document.addEventListener('keydown', (event) => {
  if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    dialog.open = !dialog.open;
  }
});
\`\`\``,
};
