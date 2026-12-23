export default {
  title: 'Command',
  summary: 'A searchable, keyboard-navigable command menu.',
  useWhen: 'power-user workflows, application search, or action pickers filtered by typing',
  avoidWhen: 'a small static choice set without search; use Select, Combobox, or Dropdown Menu',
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
  accessibility: 'Keep the input, list, empty state, groups, and items in the documented hierarchy. Arrow keys, Home, End, and Enter navigate enabled visible items.',
  rules: {
    do: `Listen for \`command-select\` and read \`event.detail.value\`. Use \`shadcn-command-dialog\` when the palette should open modally.`,
    dont: `Do not omit \`shadcn-command-empty\`; filtering can legitimately return no matches.`,
  },
};
