export default {
  title: 'Alert',
  summary: 'A persistent inline message for important contextual information.',
  useWhen: 'showing status, warnings, errors, or guidance near the content they affect',
  avoidWhen: 'the message requires an immediate decision; use Alert Dialog instead',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-alert role="status">
  <shadcn-alert-title>Saved</shadcn-alert-title>
  <shadcn-alert-description>Your changes are live.</shadcn-alert-description>
  <shadcn-alert-action><shadcn-button size="xs" variant="outline">Undo</shadcn-button></shadcn-alert-action>
</shadcn-alert>`,
  guide: `## Icon and action

An \`svg\` that is a direct child is shown before the title and the description. Put \`slot="icon"\` on any other kind of icon. \`shadcn-alert-action\` sits in the far top corner; set \`--alert-action-space\` if its content is wider than the room kept for it.

## Role

The default role is \`alert\`, which interrupts a screen reader when the message appears. For a message that is there when the page loads, set \`role="status"\` or \`role="note"\` on the element.`,
  accessibility:
    'Say what happened in text; the destructive colour does not say it. Use the default `alert` role only for messages that appear and need attention at once, and hide decorative icons with `aria-hidden="true"`.',
};
