export default {
  title: 'Item',
  summary: 'A row with media, a title, a description and actions.',
  useWhen: 'settings rows, result lists, people and files, or compact summaries',
  avoidWhen: 'menu, listbox or form behavior is required; use the component for it, or Field',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-item variant="outline">
  <shadcn-item-content>
    <shadcn-item-title>Two-factor authentication</shadcn-item-title>
    <shadcn-item-description>Verify with a code as well as your password.</shadcn-item-description>
  </shadcn-item-content>
  <shadcn-item-actions><shadcn-button size="sm">Enable</shadcn-button></shadcn-item-actions>
</shadcn-item>`,
  guide: `## Parts

\`shadcn-item-media\` (with \`variant="icon"\` or \`variant="image"\`), \`shadcn-item-content\` with a title and a description, \`shadcn-item-actions\`, and \`shadcn-item-header\` or \`shadcn-item-footer\` for a line of their own. \`variant\` is \`default\`, \`outline\` or \`muted\`; \`size\` is \`default\`, \`sm\` or \`xs\`.

## Links, buttons and lists

\`href\` makes the whole item a link and \`type="button"\` a button. Then do not put buttons or links inside it. A \`shadcn-item-group\` is a list of items; \`shadcn-item-separator\` draws a line between them.`,
  accessibility:
    'A plain item cannot be focused: use `href` or `type="button"` for one that does something. Name a group with `aria-label`. `selected` sets `aria-current`; it does not make the item part of a listbox.',
  rules: {
    do: 'Use `href` for navigation and `type="button"` for an action on the whole row.',
    dont: 'Do not nest a button or a link inside an item that is itself a link or a button.',
  },
};
