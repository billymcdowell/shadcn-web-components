export default {
  title: 'Marker',
  summary: 'A line in a conversation: a status, a system note or a labelled divider.',
  useWhen: 'showing what happened or is happening between messages, such as a tool that ran or the date',
  avoidWhen: 'the line needs a surface of its own; use Alert or Item. A divider with no text is a Separator',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: `<shadcn-marker role="status">
  <shadcn-marker-icon><shadcn-spinner></shadcn-spinner></shadcn-marker-icon>
  <shadcn-marker-content shimmer>Thinking...</shadcn-marker-content>
</shadcn-marker>`,
  guide:
    'Put a `shadcn-marker-content` in it, and a `shadcn-marker-icon` if it helps. `variant="border"` draws a line under the row and `variant="separator"` centres the words between two lines. `href` makes the marker a link; wrap the parts in a `<button>` for an action. `shimmer` on the content sweeps a highlight across words that are still under way. To stack the icon over the words, style `shadcn-marker::part(marker) { flex-direction: column }`.',
  accessibility:
    'A marker has no role. Set `role="status"` on one that reports progress, so it is announced. The icon is hidden from screen readers; give a marker with no words an `aria-label`. Do not use `role="separator"` for a labelled divider: its words would not be read.',
};
